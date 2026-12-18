/*
 * Copies database records between machines as plain SQL, so the site's content can live in git.
 *
 *   npm run db:export               site content → prisma/data/        (commit this)
 *   npm run db:export:full          every table  → backups/<date-time>/ (never commit this)
 *   npm run db:import               load prisma/data/ into the database in DATABASE_URL
 *   npm run db:import -- <folder>   load another export, such as a full backup
 *   npm run live:push               replace the live site's content with this computer's
 *   npm run live:backup             every table and file of the live site → backups/live-<date-time>/
 *
 * The live commands read the live database's address from .env.live.local (docs/DEPLOYMENT.md).
 *
 * Content is what the site is built from: settings and their publish history, projects, notes,
 * media records with their uploaded files, and saved themes. A full export adds what must stay
 * out of git: accounts and password hashes, sessions, passkeys, visitors' messages, analytics and
 * the admin activity log.
 *
 * An import replaces only the tables in the file, in one transaction, so a failed import changes
 * nothing. Apply the migrations first (npm run db:deploy): every export names the migration it was
 * made with, and the import stops if the database hasn't applied it yet.
 *
 * Only the pg driver is used (no pg_dump), so it works the same against the Docker database or a
 * hosted one.
 */
import { randomBytes } from "node:crypto";
import { cp, copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { put } from "@vercel/blob";
import { config, parse } from "dotenv";
import { Client } from "pg";

config({ quiet: true });

const ROOT = process.cwd();
const UPLOADS = path.join(ROOT, "storage", "uploads");
const CONTENT_DIR = path.join(ROOT, "prisma", "data");
const BACKUP_DIR = path.join(ROOT, "backups");

/** The site's content: safe to commit. */
const CONTENT_TABLES = ["SiteConfig", "SiteVersion", "Project", "Post", "Media", "SavedTheme"];
/** Left out of a content export on purpose. A table in neither list gets a warning, so new tables aren't missed. */
const PRIVATE_TABLES = ["User", "Session", "Passkey", "AuthChallenge", "LoginAttempt", "Message", "PageView", "Event", "Activity"];

type Kind = "content" | "full";
type Column = { name: string; nullable: boolean; serial: boolean };
type ForeignKey = { table: string; column: string; ref: string };

const ident = (name: string) => `"${name.replace(/"/g, '""')}"`;

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

/** These scripts hold one transaction open, so they prefer a direct connection over a pooled one. */
const databaseUrl = () => process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

function client(url = databaseUrl()) {
  if (!url) fail("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  return new Client({ connectionString: url });
}

function isLocalDatabase(url = databaseUrl()) {
  try {
    const host = new URL(url ?? "").hostname.replace(/^\[|\]$/g, "");
    return { local: ["localhost", "127.0.0.1", "::1"].includes(host), host };
  } catch {
    return { local: false, host: "an unreadable DATABASE_URL" };
  }
}

/** Keeps a path from the database inside its folder. */
function inside(base: string, key: string) {
  const full = path.resolve(base, key);
  return full.startsWith(path.resolve(base) + path.sep) ? full : null;
}

async function exists(p: string) {
  return stat(p).then(
    () => true,
    () => false,
  );
}

// ---------------------------------------------------------------- schema

async function tableNames(db: Client) {
  const { rows } = await db.query<{ name: string }>(
    `select table_name as name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> '_prisma_migrations'
     order by table_name`,
  );
  return rows.map((r) => r.name);
}

async function columnsOf(db: Client, table: string) {
  const { rows } = await db.query<Column>(
    `select column_name as name, is_nullable = 'YES' as nullable, coalesce(column_default like 'nextval(%', false) as serial
     from information_schema.columns
     where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'
     order by ordinal_position`,
    [table],
  );
  return rows;
}

async function primaryKeyOf(db: Client, table: string) {
  const { rows } = await db.query<{ name: string }>(
    `select a.attname as name from pg_index i
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
     where i.indrelid = $1::regclass and i.indisprimary
     order by array_position(i.indkey, a.attnum)`,
    [`public.${ident(table)}`],
  );
  return rows.map((r) => r.name);
}

async function foreignKeys(db: Client) {
  const { rows } = await db.query<ForeignKey>(
    `select src.relname as table, a.attname as column, ref.relname as ref
     from pg_constraint c
     join pg_class src on src.oid = c.conrelid
     join pg_class ref on ref.oid = c.confrelid
     join pg_namespace n on n.oid = src.relnamespace
     cross join lateral unnest(c.conkey) as k(attnum)
     join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
     where c.contype = 'f' and n.nspname = 'public'`,
  );
  return rows;
}

/** Orders tables so every table comes after the tables it points at. */
function parentsFirst(tables: string[], fks: ForeignKey[]) {
  const done: string[] = [];
  const visiting = new Set<string>();
  const visit = (t: string) => {
    if (done.includes(t) || visiting.has(t)) return;
    visiting.add(t);
    for (const fk of fks) if (fk.table === t && fk.ref !== t && tables.includes(fk.ref)) visit(fk.ref);
    visiting.delete(t);
    done.push(t);
  };
  [...tables].sort().forEach(visit);
  return done;
}

async function latestMigration(db: Client) {
  const { rows } = await db.query<{ name: string }>(
    `select migration_name as name from _prisma_migrations
     where finished_at is not null and rolled_back_at is null
     order by migration_name desc limit 1`,
  );
  return rows[0]?.name ?? null;
}

// ---------------------------------------------------------------- export

/** Opens one read-only snapshot, so every table is read from the same moment. */
async function snapshot(db: Client) {
  await db.connect();
  await db.query("begin isolation level repeatable read read only");
  await db.query("set local datestyle = 'ISO, YMD'");
  const migration = await latestMigration(db).catch(() => null);
  if (!migration) fail("This database has no applied migrations, so there is nothing to export. Run `npm run db:deploy` first.");
  return { migration, present: await tableNames(db) };
}

/** The given tables as SQL: one INSERT per row, parents before the tables that point at them. */
async function dump(db: Client, tables: string[]) {
  const fks = await foreignKeys(db);
  const ordered = parentsFirst(tables, fks);

  const body: string[] = [];
  const counts: string[] = [];
  const sequences: string[] = [];

  for (const table of ordered) {
    const columns = await columnsOf(db, table);
    // A link to a table that isn't exported (which account published a version, say) is cleared.
    const cleared = new Set(fks.filter((fk) => fk.table === table && !tables.includes(fk.ref)).map((fk) => fk.column));
    for (const c of columns) {
      if (cleared.has(c.name) && !c.nullable) fail(`${table}.${c.name} points at a table this export leaves out and can't be empty. Add that table to CONTENT_TABLES in scripts/db-data.ts.`);
    }

    const prefix = `INSERT INTO ${ident(table)} (${columns.map((c) => ident(c.name)).join(", ")}) VALUES (`;
    const values = columns.map((c) => (cleared.has(c.name) ? `'NULL'` : `quote_nullable(${ident(c.name)}::text)`)).join(", ");
    const order = (await primaryKeyOf(db, table)).map(ident).join(", ") || "1";
    const { rows } = await db.query<{ line: string }>(
      `select $1::text || array_to_string(array[${values}]::text[], ', ') || ');' as line from ${ident(table)} order by ${order}`,
      [prefix],
    );

    body.push(`-- ${table}: ${rows.length} ${rows.length === 1 ? "row" : "rows"}`, ...rows.map((r) => r.line), "");
    counts.push(`${table} (${rows.length})`);
    for (const c of columns.filter((col) => col.serial)) {
      sequences.push(
        `SELECT setval(pg_get_serial_sequence('${ident(table)}', '${c.name}'), COALESCE((SELECT MAX(${ident(c.name)}) FROM ${ident(table)}), 0) + 1, false);`,
      );
    }
  }
  return { ordered, body, counts, sequences };
}

async function exportData(kind: Kind, from?: { url: string; folder: string }) {
  const db = client(from?.url);
  const { migration, present } = await snapshot(db);
  const tables = kind === "full" ? present : CONTENT_TABLES.filter((t) => present.includes(t));
  const unknown = present.filter((t) => !CONTENT_TABLES.includes(t) && !PRIVATE_TABLES.includes(t));
  const { ordered, body, counts, sequences } = await dump(db, tables);

  const hosted = from && tables.includes("Media") ? (await db.query<{ pathname: string; url: string }>(`select pathname, url from "Media" where driver = 'vercel-blob' order by pathname`)).rows : [];
  const files = tables.includes("Media")
    ? (await db.query<{ pathname: string }>(`select pathname from "Media" where driver = 'local' order by pathname`)).rows.map((r) => r.pathname)
    : [];
  await db.query("commit");
  await db.end();

  const stamp = new Date().toLocaleString("sv-SE").slice(0, from ? 19 : 16).replace(" ", "-").replaceAll(":", "");
  const dir = kind === "content" ? CONTENT_DIR : path.join(BACKUP_DIR, from ? `${from.folder}-${stamp}` : stamp);
  await mkdir(dir, { recursive: true });

  const left = present.filter((t) => !tables.includes(t));
  const header = [
    `-- Portfolio database export: ${kind === "content" ? "site content" : "full backup"}`,
    `-- Schema migration: ${migration}`,
    `-- Kind: ${kind}`,
    `-- Tables: ${counts.join(", ")}`,
    ...(left.length ? [`-- Not included: ${left.join(", ")}`] : []),
    "--",
    "-- Load it with `npm run db:import` (see README.md). It replaces the tables above and leaves the rest alone.",
    ...(kind === "full" ? ["-- Contains password hashes, sessions and visitors' messages: keep it out of git."] : []),
    "",
  ];
  const sql = [...header, "BEGIN;", "", `TRUNCATE ${ordered.map(ident).join(", ")};`, "", ...body, ...sequences, ...(sequences.length ? [""] : []), "COMMIT;", ""].join("\n");
  const sqlFile = path.join(dir, `${kind}.sql`);
  await writeFile(sqlFile, sql);

  // Uploaded files go next to the SQL. The copy is rebuilt each time, so deleted media disappear from it too.
  const uploadsOut = path.join(dir, "uploads");
  await rm(uploadsOut, { recursive: true, force: true });
  const missing: string[] = [];
  let bytes = 0;
  for (const key of files) {
    const source = inside(UPLOADS, key);
    const to = inside(uploadsOut, key);
    if (!source || !to || !(await exists(source))) {
      missing.push(key);
      continue;
    }
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(source, to);
    bytes += (await stat(to)).size;
  }
  for (const f of hosted) {
    const to = inside(uploadsOut, f.pathname);
    const res = to && (await fetch(f.url, { signal: AbortSignal.timeout(60_000) }).catch(() => null));
    if (!to || !res || !res.ok) {
      missing.push(f.pathname);
      continue;
    }
    await mkdir(path.dirname(to), { recursive: true });
    await writeFile(to, Buffer.from(await res.arrayBuffer()));
    bytes += (await stat(to)).size;
  }

  const rel = (p: string) => path.relative(ROOT, p);
  console.log(`\nWrote ${rel(sqlFile)}`);
  console.log(`  ${counts.join(", ")}`);
  console.log(`  ${files.length + hosted.length - missing.length} uploaded files copied to ${rel(uploadsOut)}/ (${(bytes / 1024).toFixed(0)} KB)`);
  if (left.length) console.log(`  Not included: ${left.join(", ")}`);
  if (missing.length) console.warn(`\n  ${missing.length} media files are in the database but couldn't be copied:\n    ${missing.join("\n    ")}`);
  if (unknown.length && kind === "content") {
    console.warn(`\n  New tables not in either list in scripts/db-data.ts: ${unknown.join(", ")}.\n  Add each to CONTENT_TABLES (site content) or PRIVATE_TABLES (keep out of git).`);
  }
  console.log(kind === "content" ? "\nCommit prisma/data/ to move this content to another machine.\n" : "\nThis backup holds private data. Copy it to the other machine directly, never through git.\n");
}

// ---------------------------------------------------------------- import

async function importData(source: string | undefined, allowRemote: boolean) {
  const target = path.resolve(source ?? CONTENT_DIR);
  let sqlFile = target;
  if (!target.endsWith(".sql")) {
    const found = [];
    for (const name of ["content.sql", "full.sql"]) if (await exists(path.join(target, name))) found.push(path.join(target, name));
    if (found.length !== 1) fail(`Expected one content.sql or full.sql in ${path.relative(ROOT, target) || "."}, found ${found.length}.`);
    sqlFile = found[0];
  }
  if (!(await exists(sqlFile))) fail(`${sqlFile} doesn't exist. Run \`npm run db:export\` on the machine that has the data, commit prisma/data/ and pull it here.`);
  const dir = path.dirname(sqlFile);
  const sql = await readFile(sqlFile, "utf8");
  const migration = /^-- Schema migration: (.+)$/m.exec(sql)?.[1]?.trim();
  const tablesLine = /^-- Tables: (.+)$/m.exec(sql)?.[1] ?? "";
  const kind = /^-- Kind: (.+)$/m.exec(sql)?.[1]?.trim();
  if (!migration) fail(`${path.relative(ROOT, sqlFile)} isn't an export from scripts/db-data.ts.`);

  const { local, host } = isLocalDatabase();
  if (!local && !allowRemote) {
    fail(`DATABASE_URL points at ${host}, not this machine. An import replaces tables there.\nIf that is what you want, run it again with --allow-remote:  npm run db:import -- --allow-remote`);
  }

  const db = client();
  await db.connect();
  const applied = await db
    .query(`select 1 from _prisma_migrations where migration_name = $1 and finished_at is not null and rolled_back_at is null`, [migration])
    .then((r) => (r.rowCount ?? 0) > 0)
    .catch(() => null);
  if (applied === null) fail("This database has no tables yet. Run `npm run db:deploy` first, then import again.");
  if (!applied) fail(`This export was made with migration ${migration}, which this database hasn't applied.\nPull the latest code and run \`npm run db:deploy\` first, then import again.`);

  try {
    await db.query(sql); // the file has its own BEGIN and COMMIT
  } catch (err) {
    await db.query("rollback").catch(() => {});
    await db.end();
    fail(`Import failed and nothing was changed.\n${err instanceof Error ? err.message : String(err)}`);
  }
  const users = kind === "content" ? Number((await db.query<{ n: string }>(`select count(*) as n from "User"`)).rows[0]?.n ?? 0) : 1;
  await db.end();

  let copied = 0;
  const uploadsIn = path.join(dir, "uploads");
  if (await exists(uploadsIn)) {
    await mkdir(UPLOADS, { recursive: true });
    await cp(uploadsIn, UPLOADS, { recursive: true, force: true });
    copied = (await readdir(uploadsIn, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).length;
  }

  console.log(`\nImported ${path.relative(ROOT, sqlFile)}`);
  console.log(`  ${tablesLine}`);
  console.log(`  ${copied} uploaded files copied to storage/uploads/`);
  if (users === 0) console.log("\nThere is no admin account in this database yet. Open /admin and it will ask you to create the owner account.");
  console.log("");
}

// ---------------------------------------------------------------- live site

/** Keys of the live site. Git ignores this file, and Next.js doesn't load it (it would load .env.production.local). */
const LIVE_FILE = ".env.live.local";
const PUSHED = "Content pushed from a computer";
/** Entries in the live site's activity log that don't change content. */
const NOT_CONTENT = "^(Signed in|Created the owner|Changed password|Turned (on|off) two-step|(Added|Removed) a (passkey|team)|Cleared analytics)";

async function liveSettings() {
  const file = path.join(ROOT, LIVE_FILE);
  if (!(await exists(file))) fail(`${LIVE_FILE} doesn't exist. Create it with DATABASE_URL_UNPOOLED, BLOB_READ_WRITE_TOKEN and SITE_URL of the live site. docs/DEPLOYMENT.md shows where to find them.`);
  const env = parse(await readFile(file, "utf8"));
  const url = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  if (!url) fail(`${LIVE_FILE} has no DATABASE_URL_UNPOOLED.`);
  if (/-pooler\./.test(url)) fail(`The address in ${LIVE_FILE} is Neon's pooled one. Use the direct connection, whose host has no "-pooler".`);
  return { url, token: env.BLOB_READ_WRITE_TOKEN, site: env.SITE_URL?.replace(/\/+$/, ""), host: isLocalDatabase(url).host || new URL(url).hostname };
}

const backupLive = (url: string) => exportData("full", { url, folder: "live" });

/**
 * Replaces the live site's content (settings, history, projects, notes, media, saved themes) with
 * this computer's, and uploads the files it needs to Vercel Blob. Accounts, messages and analytics
 * on the live site are left alone. The live site is backed up first.
 */
async function pushLive(flags: Set<string>) {
  const live = await liveSettings();
  if (databaseUrl() === live.url) fail("This computer's database and the live one have the same address. Nothing was done.");
  if (!live.token) fail(`${LIVE_FILE} has no BLOB_READ_WRITE_TOKEN, which is needed to upload images.`);

  const here = client();
  const { migration, present } = await snapshot(here);
  const { ordered, body, counts, sequences } = await dump(here, CONTENT_TABLES.filter((t) => present.includes(t)));
  type Row = { id: string; url: string; pathname: string; size: number; mimeType: string };
  const media = (await here.query<Row>(`select id, url, pathname, size, "mimeType" from "Media" where driver = 'local' order by pathname`)).rows;
  const pending = (await here.query<{ n: boolean }>(`select draft <> published as n from "SiteConfig" where id = 'main'`)).rows[0]?.n;
  await here.query("commit");
  await here.end();
  for (const m of media) if (!(await exists(inside(UPLOADS, m.pathname) ?? ""))) fail(`storage/uploads/${m.pathname} is missing on this computer, so the live site would show a broken image. Upload it again in the admin, or delete it there.`);

  const there = client(live.url);
  await there.connect();
  const theirs = await latestMigration(there).catch(() => null);
  if (theirs !== migration) fail(`The live database is at migration ${theirs ?? "none"} and this computer is at ${migration}. Deploy the same version of the code first.`);

  // Content edited in the live admin since the last push would be lost, so that needs a clear yes.
  const state = (
    await there.query<{ empty: boolean; edited: boolean }>(
      `with last as (select max("createdAt") as at from "Activity" where action = $1),
       rows as (
         select "updatedAt" as t from "Project" union all select "updatedAt" from "Post"
         union all select "createdAt" from "Media" union all select "createdAt" from "SiteVersion"),
       edits as (select "createdAt" as t from "Activity" where action <> $1 and action !~ $2 union all select "updatedAt" from "SiteConfig" where exists (select 1 from last where at is not null))
       select not exists (select 1 from rows) and not exists (select 1 from edits) as empty,
              case when last.at is null then exists (select 1 from rows) or exists (select 1 from edits)
                   else exists (select 1 from (select t from rows union all select t from edits) x where x.t > last.at) end as edited
       from last`,
      [PUSHED, NOT_CONTENT],
    )
  ).rows[0];
  const existing = new Map((await there.query<Row>(`select id, url, pathname, size, "mimeType" from "Media" where driver = 'vercel-blob'`)).rows.map((m) => [m.id, m]));

  console.log(`\nFrom this computer to ${live.host}\n  ${counts.join(", ")}`);
  if (pending) console.log("  This computer has unpublished changes. They arrive as unpublished changes too.");
  if (state.edited && !flags.has("--force")) {
    await there.end();
    fail("The live site's content was changed in its own admin since the last push, and a push would replace those changes.\nIf that is what you want, run:  npm run live:push -- --force");
  }
  if (!flags.has("--yes")) {
    if (!process.stdin.isTTY) fail("Run this in a terminal so you can confirm it, or add --yes.");
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question("\nThis replaces the live site's content. Type push to go ahead: ");
    ask.close();
    if (answer.trim().toLowerCase() !== "push") fail("Nothing was changed.");
  }
  if (!state.empty) {
    console.log("\nBacking up the live site first…");
    await backupLive(live.url);
  }

  // Files first: until the rows below point at them, uploading changes nothing visitors see.
  const moved: { id: string; url: string; pathname: string }[] = [];
  let uploaded = 0;
  for (const m of media) {
    const pathname = `media/${m.pathname}`;
    const have = existing.get(m.id);
    if (have && have.pathname === pathname && have.size === m.size) {
      moved.push({ id: m.id, url: have.url, pathname });
      continue;
    }
    const blob = await put(pathname, await readFile(path.join(UPLOADS, m.pathname)), {
      access: "public",
      token: live.token,
      contentType: m.mimeType,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 365 * 24 * 3600,
    });
    moved.push({ id: m.id, url: blob.url, pathname: blob.pathname });
    uploaded++;
  }

  const ticket = randomBytes(32).toString("base64url");
  try {
    await there.query("begin");
    await there.query([`TRUNCATE ${ordered.map(ident).join(", ")};`, ...body, ...sequences].join("\n"));
    await there.query(
      `update "Media" m set driver = 'vercel-blob', url = v.url, pathname = v.pathname
       from jsonb_to_recordset($1::jsonb) as v(id text, url text, pathname text) where m.id = v.id`,
      [JSON.stringify(moved)],
    );
    const now = "now() at time zone 'utc'";
    await there.query(`insert into "Activity" (id, action, target, "createdAt") values ($1, $2, $3, ${now})`, [`push-${ticket.slice(0, 16)}`, PUSHED, `${media.length} files`]);
    await there.query(`insert into "AuthChallenge" (id, challenge, purpose, "expiresAt", "createdAt") values ($1, $2, 'refresh', ${now} + interval '5 minutes', ${now})`, [`refresh-${ticket.slice(0, 16)}`, ticket]);
    await there.query("commit");
  } catch (err) {
    await there.query("rollback").catch(() => {});
    await there.end();
    fail(`The push failed and the live site's content is unchanged.\n${err instanceof Error ? err.message : String(err)}`);
  }
  await there.end();
  console.log(`\nPushed. ${uploaded} files uploaded, ${moved.length - uploaded} already there.`);

  const refreshed =
    live.site &&
    (await fetch(`${live.site}/api/refresh`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticket }), signal: AbortSignal.timeout(30_000) }).then(
      (r) => r.ok,
      () => false,
    ));
  console.log(refreshed ? `${live.site} now shows the new content.\n` : "The live pages couldn't be refreshed, so they may show the old content for up to an hour.\n");
}

// ---------------------------------------------------------------- main

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const flags = new Set(rest.filter((a) => a.startsWith("--")));
  const positional = rest.filter((a) => !a.startsWith("--"));

  if (command === "export") return exportData(flags.has("--full") ? "full" : "content");
  if (command === "import") return importData(positional[0], flags.has("--allow-remote"));
  if (command === "push-live") return pushLive(flags);
  if (command === "backup-live") return backupLive((await liveSettings()).url);
  fail("Usage: tsx scripts/db-data.ts export [--full] | import [folder] [--allow-remote] | push-live [--yes] [--force] | backup-live");
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
