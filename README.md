# Portfolio

A developer portfolio with its own admin console. Everything visitors see — theme, fonts, colours, layout, content, SEO — is edited in the admin and published in one step.

- **Site:** Next.js 16 (App Router), React 19, Motion
- **Data:** PostgreSQL with Prisma 7
- **Hosting:** built for Vercel with a managed Postgres (Neon, Supabase or Vercel Postgres) and Vercel Blob for media

The seeded content is placeholder: "Ellis Marr", the clients and the projects are fictional. Replace them from the admin.

## Run it locally

You need Node 20 or newer and Docker.

```bash
cp .env.example .env          # then fill in the values
npm install
npm run db:up                 # Postgres in Docker on port 5433
npx prisma migrate dev        # creates the tables
npm run db:seed               # owner account + placeholder content
npm run dev                   # http://localhost:3100
```

Sign in at **/admin** with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env`. Change the password under Settings → Account after the first sign-in.

The seed also adds 45 days of sample analytics and two sample messages so the dashboard has something to show. Remove the analytics under Settings → Data.

## How editing and publishing work

- **Site settings** (profile, services, experience, theme, layout, navigation, SEO, features) are saved as *unpublished changes*. The top bar shows how many there are. **Preview** opens the site with them applied; **Publish** makes them live in one step. **Discard** goes back to what's live.
- **Projects** are saved directly. A project marked *Published* is live as soon as you save; a *Draft* only shows in preview.
- **Media** (alt text, focal point) updates straight away.

Public pages are static and cached. Publishing or saving a project refreshes them.

## What the admin can change

| Area | What you control |
| --- | --- |
| Theme | 4 presets (Poster, Index, Workbench, Riso), your own saved themes, light and dark palettes with contrast checks, default mode and visitor switching, display/body/code fonts from Google Fonts (or any family by name), weight, spacing, line height, case and width, type scale, corner radius, line weight, section spacing, content width, motion level, page transition (fade, curtain, colour wipe), film grain, link underlines |
| Layout | Order, show/hide, add or remove home sections; each section has its own layouts and options (hero: poster, statement, console; work: stacked panels, index list, app windows; services: rows, columns, panel; and more). Navigation links, search menu, light/dark button, sticky nav, nav button. Case study layout (editorial, docs, poster). Work page layout and filters. Footer |
| Projects | Title, summary, intro, slug, client, year, role, team, timeline, stack, tags, colour, cover, live/repo links, SEO title and description, featured, draft/published, drag to reorder, duplicate. Case studies are built from blocks: text, heading, image, gallery, quote, code (highlighted), diagram, key facts, callout, embed, divider |
| Content | Profile, headline, intro, bio, availability, portrait, CV, social links, services with open/waitlist status, experience |
| Media | Drag-and-drop uploads, focal point, alt text, usage check before deleting |
| Inbox | Contact form messages with folders, star, archive, spam, reply; form questions, success message, booking link |
| SEO | Titles, descriptions, share image (generated from your theme or uploaded), search engine visibility, a checklist |
| Analytics | Visitors, views, pages, sources, countries, devices. No cookies; visitor ids are hashed and reset daily |
| Settings | Account, password, two-step sign-in (TOTP), sessions, team members (owner/editor), feature switches, JSON export and import |

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel.
2. Create a Postgres database (Neon via the Vercel marketplace is simplest) and set `DATABASE_URL`.
3. Create a Blob store in the Vercel project. That sets `BLOB_READ_WRITE_TOKEN`; also set `STORAGE_DRIVER=vercel-blob`.
4. Set `SITE_URL` to your domain and `ANALYTICS_SALT` to a random string (`openssl rand -hex 32`).
5. Deploy. The `vercel-build` script runs `prisma migrate deploy` before building.
6. Open `/admin`. With no accounts yet, it asks you to create the owner account.

Optional: set `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` and `NOTIFY_EMAIL_TO` to get an email for each new message.

To start production with the placeholder content instead of an empty site, run `npm run db:seed` once with `DATABASE_URL` pointing at the production database.

## Extending it

- **New theme preset:** add an entry to `PRESETS` in `src/lib/theme/presets.ts`.
- **New section layout:** add a variant to the section in `src/lib/site/sections.ts`, render it in `src/components/site/sections/`, and add a thumbnail in `src/components/admin/VariantThumb.tsx`.
- **New section option:** add a field to the section's `fields` in `sections.ts`. The admin form is generated from it.
- **New case study block:** extend `BlockSchema` in `src/lib/content/blocks.ts`, render it in `src/components/site/case/Blocks.tsx`, and add its editor in `src/components/admin/BlockEditor.tsx`.

All public styling reads CSS variables written by `src/lib/theme/css.ts`, so new components pick up every theme automatically.

## Project layout

```
prisma/                 schema, migrations, seed and placeholder artwork
src/app/(site)/         public pages, site styles, contact form action
src/app/admin/          sign-in, console pages, server actions, admin styles
src/app/api/            analytics beacon, uploads, preview mode, export
src/components/site/    sections, case study, search menu, transitions
src/components/admin/   console shell, theme studio, layout builder, editors
src/lib/site/           settings schema, defaults, draft/publish store
src/lib/theme/          presets, font catalogue, theme → CSS
src/lib/auth/           passwords (scrypt), sessions, two-step codes, rate limits
```

## Security notes

- Passwords are hashed with scrypt; sessions are random tokens stored hashed, in an HttpOnly cookie.
- Sign-in attempts are rate limited; two-step sign-in uses standard 6-digit authenticator codes.
- Every admin action checks the session on the server. Owners manage people and data; editors manage content.
- Uploads are limited by type and size and served with a strict Content-Security-Policy.
- The admin sends `noindex` headers, and `robots.txt` keeps crawlers out of `/admin` and `/api`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3100 |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:up` | Start the local Postgres container |
| `npm run db:migrate` | Create and apply a migration after changing the schema |
| `npm run db:seed` | Add the owner account and placeholder content (safe to re-run) |
| `npm run db:reset` | Drop and recreate the local database |
| `npm run db:studio` | Browse the database |
