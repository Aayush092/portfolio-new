# Putting the site online

The live site runs on four services, all with free plans that fit a portfolio:

| Part | Service | Notes |
| --- | --- | --- |
| Site and admin | Vercel, functions in Singapore (`sin1`) | Region set in `vercel.json` |
| Database | Neon Postgres, Singapore | Keep it in the same region as the functions |
| Images and files | Vercel Blob, **public** store | |
| Email for new messages | Resend | Optional |

Vercel's free Hobby plan is for personal, non-commercial use. Move to Pro if you sell services through the site.

## 1. Choose the live branch

Vercel publishes the branch `main` if there is one, otherwise `master`. On GitHub, `main` holds only an old README, so publish `master` instead:

1. On GitHub, open the repository's **Settings** and change the default branch to `master`.
2. Delete the old `main` branch.

Work on `development` and merge into `master` to publish. Every other branch gets its own preview address.

## 2. Create the project

1. In Vercel, choose **Create New**, then **Project**, and import the repository.
2. Add these environment variables for **Production**. Make the second and third ones type **Secret**.

   | Name | Value |
   | --- | --- |
   | `STORAGE_DRIVER` | `vercel-blob` |
   | `ANALYTICS_SALT` | A random string. Never change it later |
   | `ADMIN_SETUP_KEY` | Another random string. You type it once, in step 5 |
   | `SITE_URL` | `https://<your-project>.vercel.app`, without a slash at the end |

   To make a random string, run this twice:

   ```powershell
   node -p "require('crypto').randomBytes(32).toString('hex')"
   ```

3. Press **Deploy**. This first deploy stops with a list of missing settings. That is expected: the database and storage come next.

## 3. Add the database

1. In the Vercel Marketplace, install **Neon** and choose **Create New Neon Account**.
2. Choose the **Singapore** region. It can't be changed later.
3. Connect it to the project. Under **Create database branch for deployment**, select **Preview** and leave Production off. Each preview then gets its own copy of the database.
4. In the project's environment variables, add `PREVIEW_DATABASE` with the value `branch`, for **Preview** only.

This sets `DATABASE_URL` (pooled, for the site) and `DATABASE_URL_UNPOOLED` (direct, for migrations).

If you skip preview branches, leave `PREVIEW_DATABASE` out. Previews then never run migrations, so they can't change the live database's structure. If they use the live `DATABASE_URL`, anything edited in a preview's admin still changes the live site.

## 4. Add file storage

1. In the project's **Storage** tab, choose **Create Storage**, then **Blob**.
2. Set access to **Public** and the region to Singapore. Neither can be changed later.
3. When connecting it to the project, tick **Add a read-write token env var to this connection**. Uploads don't work without it.

## 5. Deploy and claim the site

1. Open **Deployments** and redeploy the latest one. It creates the tables and publishes an empty site with placeholder text.
2. Open `/admin` on the new address straight away. Create your account, using `ADMIN_SETUP_KEY` as the setup key.
3. In **Settings**, then **Security**, turn on two-step sign-in or add a passkey.
4. Remove `ADMIN_SETUP_KEY` from Vercel. Without it nobody can create an owner account.

## 6. Move your content live

On your computer, create a file called `.env.live.local` in this folder. Git ignores it.

```
DATABASE_URL_UNPOOLED="postgresql://…"
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_…"
SITE_URL="https://<your-project>.vercel.app"
```

- **Database address:** in the Neon console press **Connect**, and turn **Connection pooling** off. The host must not contain `-pooler`.
- **Blob token:** in the Blob store's settings in Vercel.

Publish any waiting changes in your local admin, then run:

```powershell
npm run live:push
```

It uploads the images, replaces the live content in one step and refreshes the pages. Accounts, messages and analytics on the live site stay as they are.

**From now on, edit in the live admin.** If you push again after editing there, the push stops rather than overwrite those edits. It also backs up the live site before every push after the first.

## 7. Your own domain and email

**Domain**

1. In the project's **Settings**, open **Domains** and add yours. Set the DNS records Vercel shows.
2. Change `SITE_URL` to the new address in Vercel and in `.env.live.local`, then redeploy.
3. Add passkeys again: they only work on the address where they were made.

**Email for new messages**

1. In Resend, add your domain and set its DNS records.
2. In Vercel, set `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` (an address on that domain) and `NOTIFY_EMAIL_TO`, then redeploy.

## Looking after it

**Back up every week, and before big changes.** Neon's free plan only goes back 6 hours.

```powershell
npm run live:backup
```

This saves every table and file to `backups/live-<date-time>/`. It holds password hashes and visitors' messages, so keep it private and never in git: this repository is public.

| When | Do this |
| --- | --- |
| A deploy broke the site | Vercel: **Instant Rollback** on the production deployment. It restores the code, not the database |
| Content was changed by mistake | Admin: **History**, then roll back |
| Data was lost in the last 6 hours | Neon: restore the branch to an earlier time |
| Data was lost before that | Apply the migrations to a new database, then `npm run db:import -- backups/live-… --allow-remote` with `DATABASE_URL` set to it |
| The site is being flooded | Vercel: **Firewall**, then **Enable Attack Mode** |

**Changing the database structure.** Migrations run before the new code goes live, and a rollback doesn't undo them. Add columns and tables in one deploy, and remove old ones in a later deploy, once nothing uses them.

## What protects the live site

- A production deploy stops if a required setting is missing or still a placeholder (`scripts/vercel-build.mjs`).
- The owner account needs `ADMIN_SETUP_KEY`, so a stranger can't claim a new site.
- GitHub checks types, migrations and the build on every push (`.github/workflows/ci.yml`).
- Other sites can't show this one in a frame, and one address can't flood the analytics.
- Pages already visited keep working while the database is unreachable.
