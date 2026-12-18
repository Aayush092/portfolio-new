/*
 * The build Vercel runs (`vercel-build` in package.json). Before building it:
 *
 *  - stops a production deploy that is missing a setting, with a list of what to fix, instead of
 *    putting a half-working site online;
 *  - applies new database migrations. A preview does that only when PREVIEW_DATABASE=branch, which
 *    says previews have a database of their own (Neon's preview branches). Otherwise an unfinished
 *    branch could change the live database.
 */
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const local = /localhost|127\.0\.0\.1|example\.com/;

/** What is wrong with the production settings: `errors` stop the deploy, `warnings` don't. */
export function checkSettings(env) {
  const errors = [];
  const warnings = [];
  const db = env.DATABASE_URL ?? "";
  if (!/^postgres(ql)?:\/\//.test(db) || local.test(db)) errors.push("DATABASE_URL must be your hosted database's connection string.");
  else if (/-pooler\./.test(db) && !env.DATABASE_URL_UNPOOLED) errors.push("DATABASE_URL_UNPOOLED is missing. Migrations need Neon's direct connection (the address without -pooler).");

  const site = env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (!/^https:\/\//.test(site) || local.test(site)) errors.push("SITE_URL must be the site's public address, starting with https://.");
  else if (!env.SITE_URL) warnings.push(`SITE_URL isn't set, so shared links use ${site}. Set it once you have your own domain.`);

  if ((env.ANALYTICS_SALT ?? "").length < 32) errors.push("ANALYTICS_SALT must be a random string of at least 32 characters (openssl rand -hex 32).");
  if (env.STORAGE_DRIVER !== "vercel-blob") errors.push("STORAGE_DRIVER must be vercel-blob. Files saved to Vercel's own disk disappear.");
  if (!env.BLOB_READ_WRITE_TOKEN) errors.push("BLOB_READ_WRITE_TOKEN is missing. Connect a public Blob store to this project and tick the option that adds a read-write token.");

  if ((env.ADMIN_SETUP_KEY ?? "").length < 16) warnings.push("ADMIN_SETUP_KEY isn't set (16 characters or more). You need it to create the owner account; afterwards you can remove it.");
  const email = ["RESEND_API_KEY", "NOTIFY_EMAIL_FROM", "NOTIFY_EMAIL_TO"].filter((k) => !env[k]);
  if (email.length) warnings.push(`No email is sent for new messages until these are set: ${email.join(", ")}. Messages still reach the admin's inbox.`);
  return { errors, warnings };
}

function build(env) {
  const run = (command) => {
    try {
      execSync(command, { stdio: "inherit", env });
    } catch (err) {
      console.error(`\n${command} failed, so nothing was deployed. Its own message is above.`);
      process.exit(err.status || 1);
    }
  };
  const production = env.VERCEL_ENV === "production";
  if (production) {
    const { errors, warnings } = checkSettings(env);
    for (const w of warnings) console.warn(`Note: ${w}`);
    if (errors.length) {
      console.error(`\nThis deploy needs ${errors.length === 1 ? "one setting" : `${errors.length} settings`} fixed (Project Settings > Environment Variables, Production):\n${errors.map((e) => `  - ${e}`).join("\n")}\n`);
      process.exit(1);
    }
  }
  run("npx prisma generate");
  if (production || env.PREVIEW_DATABASE === "branch") run("npx prisma migrate deploy");
  else console.log("Preview without its own database: migrations skipped. See docs/DEPLOYMENT.md.");
  run("npx next build");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) build(process.env);
