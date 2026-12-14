/*
 * Copies database records between machines as plain SQL, so the site's content can live in git.
 *
 *   npm run db:export               site content → prisma/data/        (commit this)
 *   npm run db:export:full          every table  → backups/<date-time>/ (never commit this)
 *   npm run db:import               load prisma/data/ into the database in DATABASE_URL
 *   npm run db:import -- <folder>   load another export, such as a full backup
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
import { cp, copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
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

function client() {
  const url = process.env.DATABASE_URL;
  if (!url) fail("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  return new Client({ connectionString: url });
}

function isLocalDatabase() {
  try {
    const host = new URL(process.env.DATABASE_URL ?? "").hostname.replace(/^\[|\]$/g, "");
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

async function exportData(kind: Kind) {
  const db = client();
  await db.connect();
  // One read-only snapshot, so every table is from the same moment.
  await db.query("begin isolation level repeatable read read only");
  await db.query("set local datestyle = 'ISO, YMD'");

  const migration = await latestMigration(db).catch(() => null);
  if (!migration) fail("This database has no applied migrations, so there is nothing to export. Run `npm run db:deploy` first.");

  const present = await tableNames(db);
  const tables = kind === "full" ? present : CONTENT_TABLES.filter((t) => present.includes(t));
  const unknown = present.filter((t) => !CONTENT_TABLES.includes(t) && !PRIVATE_TABLES.includes(t));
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

  const files = tables.includes("Media")
    ? (await db.query<{ pathname: string }>(`select pathname from "Media" where driver = 'local' order by pathname`)).rows.map((r) => r.pathname)
    : [];
  await db.query("commit");
  await db.end();

  const stamp = new Date().toLocaleString("sv-SE").slice(0, 16).replace(" ", "-").replace(":", "");
  const dir = kind === "content" ? CONTENT_DIR : path.join(BACKUP_DIR, stamp);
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
    const from = inside(UPLOADS, key);
    const to = inside(uploadsOut, key);
    if (!from || !to || !(await exists(from))) {
      missing.push(key);
      continue;
    }
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(from, to);
    bytes += (await stat(to)).size;
  }

  const rel = (p: string) => path.relative(ROOT, p);
  console.log(`\nWrote ${rel(sqlFile)}`);
  console.log(`  ${counts.join(", ")}`);
  console.log(`  ${files.length - missing.length} uploaded files copied to ${rel(uploadsOut)}/ (${(bytes / 1024).toFixed(0)} KB)`);
  if (left.length) console.log(`  Not included: ${left.join(", ")}`);
  if (missing.length) console.warn(`\n  ${missing.length} media files are in the database but missing from storage/uploads:\n    ${missing.join("\n    ")}`);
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

// ---------------------------------------------------------------- main

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const flags = new Set(rest.filter((a) => a.startsWith("--")));
  const positional = rest.filter((a) => !a.startsWith("--"));

  if (command === "export") return exportData(flags.has("--full") ? "full" : "content");
  if (command === "import") return importData(positional[0], flags.has("--allow-remote"));
  fail("Usage: tsx scripts/db-data.ts export [--full] | import [folder] [--allow-remote]");
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
