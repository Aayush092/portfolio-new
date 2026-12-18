# Portfolio

A developer portfolio with its own admin console. Everything visitors see (theme, fonts, colours, layout, content, SEO) is edited in the admin and published in one step.

- **Site:** Next.js 16 (App Router), React 19, Motion
- **Data:** PostgreSQL with Prisma 7
- **Hosting:** built for Vercel with a managed Postgres (Neon, Supabase or Vercel Postgres) and Vercel Blob for media

`npm run db:seed` fills an empty database with placeholder content for a fictional developer, "Ellis Marr". The site's own content is kept in git under `prisma/data/` (see [Database](#database)).

## Run it locally

You need Node 20 or newer and Docker.

### On a new machine, with the content from git

```bash
git clone <this repository> portfolio && cd portfolio
cp .env.example .env          # then fill in the values
npm install
npm run db:up                 # Postgres in Docker on port 5434
npm run db:deploy             # creates the tables from prisma/migrations
npm run db:import             # loads the content from prisma/data
npm run dev                   # http://localhost:3100
```

Open **/admin**. Accounts aren't stored in git, so on a fresh database it asks you to create the owner account. To bring your existing account across as well, use a [full backup](#full-backup-including-accounts-messages-and-analytics) instead.

### From scratch, with placeholder content

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:deploy
npm run db:seed               # owner account + placeholder content
npm run dev
```

Sign in at **/admin** with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env`, then change the password under Settings → Account. The seed also adds 45 days of sample analytics and two sample messages; clear the analytics under Settings → Data.

## Database

### What's stored

| Kind | Tables | In git? |
| --- | --- | --- |
| Schema | `prisma/schema.prisma` and the SQL migrations in `prisma/migrations/` | Yes |
| Site content | `SiteConfig` (all settings, draft and published), `SiteVersion` (publish history), `Project`, `Post` (notes), `Media` (file records), `SavedTheme`, plus the uploaded files | Yes, in `prisma/data/` once you run `npm run db:export` |
| Private | `User` (accounts and password hashes), `Session`, `Passkey`, `AuthChallenge`, `LoginAttempt`, `Message` (visitors' contact messages), `PageView` and `Event` (analytics), `Activity` (admin log) | **No.** Only in a full backup, which is gitignored |

### Changing the schema

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name what-changed` creates a new folder in `prisma/migrations/` and applies it locally.
3. Commit the migration folder. Other machines apply it with `npm run db:deploy`.
4. If the new table is site content, add it to `CONTENT_TABLES` in `scripts/db-data.ts`; otherwise add it to `PRIVATE_TABLES`. The export warns about tables in neither list.

### Moving content to another machine through git

On the machine that has the data:

```bash
npm run db:export             # writes prisma/data/content.sql and prisma/data/uploads/
git add prisma/data && git commit -m "Update site content" && git push
```

On the other machine:

```bash
git pull
npm install                   # if dependencies changed
npm run db:up
npm run db:deploy             # apply any new migrations first
npm run db:import
```

What the import does:

- It replaces the content tables (settings, history, projects, notes, media records, saved themes) in one transaction. If anything fails, nothing changes.
- It leaves accounts, messages and analytics alone, so you stay signed in.
- It copies the uploaded files into `storage/uploads/`.
- It overwrites content edited on that machine since its last export. Run `npm run db:export` there first if you need to keep it.
- Each export records the migration it was made with. The import stops and asks you to run `npm run db:deploy` if the database is behind.

`prisma/data/content.sql` is plain SQL with one `INSERT` per row, so `git diff` shows exactly what changed. It includes drafts, unpublished changes and the public email in your profile, so anyone who can read the repository can read those too.

### Full backup, including accounts, messages and analytics

```bash
npm run db:export:full        # writes backups/<date-time>/full.sql and uploads/
```

`backups/` is gitignored because the backup holds password hashes, sessions and visitors' messages. Copy the folder to the other machine directly (AirDrop, a USB drive or private storage), then run:

```bash
npm run db:deploy
npm run db:import -- backups/2026-12-14-1030
```

This replaces every table, so you can sign in with the same account and keep your inbox and analytics.

### Hosted databases

Both commands use `DATABASE_URL`. To take a copy of a hosted database, set it for one command:

```bash
DATABASE_URL="postgresql://…" npm run db:export:full
```

Exporting only reads. Media stored in Vercel Blob keep their Blob links, so they also show locally.

Importing replaces tables, so the import refuses any database that isn't on this machine unless you add `--allow-remote`. Don't fill a Vercel deployment with `db:import` or `db:seed`: both store media as local files, which Vercel can't serve. Start production empty and add content in the admin.

### Opening the database

- **Prisma Studio** (browse and edit rows in the browser): `npm run db:studio`
- **SQL shell** (no password needed): `docker exec -it portfolio-db psql -U portfolio -d portfolio`. Table names are capitalised, so quote them: `select title, status from "Project";`
- **A database app** (TablePlus, DBeaver, Postico, pgAdmin): host `localhost`, port `5434`, database and user `portfolio`, password `POSTGRES_PASSWORD` from `.env`

Public pages are cached for up to an hour and refreshed when you publish. A change made directly in the database may not show until then; use the admin where you can.

## How editing and publishing work

- **Site settings** (profile, services, experience, theme, layout, navigation, contact form, SEO, features) are saved as *unpublished changes*. The top bar shows how many there are. **Preview** opens the site with them applied; **Publish** makes them live in one step. **Discard** goes back to what's live.
- **History** keeps the last 50 publishes, so you can see what changed and go back to an earlier version.
- **Projects** and **notes** are saved directly. One marked *Published* is live as soon as you save; a *Draft* only shows in preview.
- **Media** details (alt text, focal point) update straight away.

Public pages are static and cached. Publishing, or saving a project or note, refreshes them.

## What the admin can change

| Area | What you control |
| --- | --- |
| Theme | 4 presets (Poster, Index, Workbench, Riso), your own saved themes, light and dark palettes with contrast checks, default mode and visitor switching, display/body/code fonts from Google Fonts (or any family by name), weight, spacing, line height, case and width, type scale, corner radius, line weight, section spacing, content width, motion level, page transition (fade, curtain, colour wipe), film grain, link underlines |
| Layout | Order, show/hide, add or remove home sections (hero, work, services, about, experience, notes, contact, marquee, text, call to action); each has its own layouts and options. Navigation links, search menu, light/dark button, sticky nav, nav button. Case study layout (editorial, docs, poster). Work page layout and filters. Footer |
| Projects | Title, summary, intro, slug, client, year, role, team, timeline, stack, tags, colour, cover, live/repo links, SEO title and description, featured, draft/published, drag to reorder, duplicate. Case studies are built from blocks: text, heading, image, gallery, quote, code (highlighted), diagram, key facts, callout, embed, divider |
| Writing | Notes and articles with the same blocks, tags, cover and SEO fields. Published notes appear on `/notes`, in the RSS feed at `/notes/rss.xml` and in the optional Notes section |
| Content | Profile, headline, intro, bio, availability, portrait, CV, social links, services with open/waitlist status, experience |
| Media | Drag-and-drop uploads, focal point, alt text, usage check before deleting. Photos are turned the right way up, stripped of metadata (including GPS location), shrunk to 2560px and converted to WebP when smaller, with a blurred preview while they load |
| Inbox | Contact form messages with folders, star, archive, spam, reply; form questions, success message, booking link. Likely spam goes to the Spam folder with its reasons and sends no email |
| SEO | Titles, descriptions, share image (generated from your theme or uploaded), search engine visibility, structured data for search engines, a checklist |
| Analytics | Visitors, views, pages, sources, countries, devices, plus email clicks, outbound links and downloads. No cookies; visitor ids are hashed and reset daily |
| History | The last 50 publishes, with what changed, and going back to one |
| Settings | Account, password, two-step sign-in (TOTP), passkeys, sessions, team members (owner/editor), feature switches, JSON export and import of settings |

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel.
2. Create a Postgres database (Neon via the Vercel marketplace is simplest) and set `DATABASE_URL`.
3. Create a Blob store in the Vercel project. That sets `BLOB_READ_WRITE_TOKEN`; also set `STORAGE_DRIVER=vercel-blob`.
4. Set `SITE_URL` to your domain and `ANALYTICS_SALT` to a random string (`openssl rand -hex 32`).
5. Deploy. The `vercel-build` script runs `prisma migrate deploy` before building.
6. Open `/admin`. With no accounts yet, it asks you to create the owner account.

Optional: set `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` and `NOTIFY_EMAIL_TO` to get an email for each new message, and `CONTACT_SECRET` to sign contact form tokens with their own key (it falls back to `ANALYTICS_SALT`). Every variable is described in `.env.example`.

## Extending it

- **New theme preset:** add an entry to `PRESETS` in `src/lib/theme/presets.ts`.
- **New section layout:** add a variant to the section in `src/lib/site/sections.ts`, render it in `src/components/site/sections/`, and add a thumbnail in `src/components/admin/VariantThumb.tsx`.
- **New section option:** add a field to the section's `fields` in `sections.ts`. The admin form is generated from it.
- **New case study block:** extend `BlockSchema` in `src/lib/content/blocks.ts`, render it in `src/components/site/case/Blocks.tsx`, and add its editor in `src/components/admin/BlockEditor.tsx`.
- **New table:** see [Changing the schema](#changing-the-schema).

All public styling reads CSS variables written by `src/lib/theme/css.ts`, so new components pick up every theme automatically.

## Project layout

```
prisma/                 schema, migrations, seed and placeholder artwork
prisma/data/            site content export (content.sql + uploads/), made by npm run db:export
scripts/db-data.ts      database export and import
src/app/(site)/         public pages (home, work, notes, RSS), site styles, contact form action
src/app/admin/          sign-in, console pages, server actions, admin styles
src/app/api/            analytics beacon, uploads, preview mode, export
src/components/site/    sections, case study, search menu, transitions
src/components/admin/   console shell, theme studio, layout builder, editors
src/lib/site/           settings schema, defaults, draft/publish store
src/lib/theme/          presets, font catalogue, theme → CSS
src/lib/auth/           passwords (scrypt), sessions, two-step codes, passkeys, rate limits
src/lib/                image clean-up, spam checks, analytics, structured data, storage
storage/uploads/        media uploaded with the local storage driver (gitignored)
backups/                full backups (gitignored)
```

## Security notes

- Passwords are hashed with scrypt; sessions are random tokens stored hashed, in an HttpOnly cookie.
- Sign-in attempts are rate limited. Two-step sign-in uses standard 6-digit authenticator codes; passkeys replace both the password and the code.
- Every admin action checks the session on the server. Owners manage people and data; editors manage content.
- Uploads are limited by type and size, stripped of metadata, and served with a strict Content-Security-Policy.
- The contact form drops obvious bots (hidden field, signed form token, timing) and scores the rest for spam.
- The admin sends `noindex` headers, and `robots.txt` keeps crawlers out of `/admin` and `/api`.
- Accounts, sessions, messages and analytics never go into git. Full backups stay in the gitignored `backups/` folder.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3100 |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:up` | Start the local Postgres container |
| `npm run db:deploy` | Apply the migrations in `prisma/migrations/` |
| `npm run db:migrate` | Create and apply a new migration after changing the schema |
| `npm run db:export` | Export site content to `prisma/data/` for git |
| `npm run db:export:full` | Export everything to `backups/<date-time>/` (keep out of git) |
| `npm run db:import` | Load `prisma/data/`, or a backup folder given after `--` |
| `npm run db:seed` | Add the owner account and placeholder content (safe to re-run) |
| `npm run db:reset` | Drop and recreate the local database. Run `npm run db:export` first if you want to keep the content |
| `npm run db:studio` | Browse the database |
