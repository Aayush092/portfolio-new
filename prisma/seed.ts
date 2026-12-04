/* Seeds a fresh database with placeholder content for the fictional developer "Ellis Marr".
   Safe to run more than once: existing users, settings and projects are left alone.
   Pass --reset-site to overwrite site settings with the defaults. */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import type { Block } from "../src/lib/content/blocks";
import { DEFAULT_SITE } from "../src/lib/site/defaults";
import { bookingCalendar, harbourBoard, phoneApp, quillReport, runDetail, tokenTable } from "./seed-art";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const UPLOAD_DIR = path.join(process.cwd(), "storage", "uploads");
const json = (v: unknown) => v as Prisma.InputJsonValue;
let n = 0;
const id = () => `s${(n++).toString(36)}`;

async function media(filename: string, svg: string, alt: string, w = 1600, h = 1000) {
  const existing = await db.media.findFirst({ where: { filename } });
  if (existing) return existing.id;
  const key = `seed/${randomBytes(4).toString("hex")}-${filename}`;
  const full = path.join(UPLOAD_DIR, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, svg);
  const row = await db.media.create({
    data: { url: `/media/${key}`, pathname: key, driver: "local", filename, mimeType: "image/svg+xml", size: Buffer.byteLength(svg), width: w, height: h, alt },
  });
  return row.id;
}

async function main() {
  // Owner account
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding.");
  const owner = await db.user.findUnique({ where: { email } });
  if (!owner) {
    await db.user.create({ data: { email, name: process.env.ADMIN_NAME || "Site owner", passwordHash: await hashPassword(password), role: "OWNER" } });
    console.log(`Created owner account ${email}`);
  } else {
    console.log(`Owner account ${email} already exists, password unchanged`);
  }

  // Site settings
  const reset = process.argv.includes("--reset-site");
  const config = await db.siteConfig.findUnique({ where: { id: "main" } });
  if (!config || reset) {
    await db.siteConfig.upsert({
      where: { id: "main" },
      update: { draft: json(DEFAULT_SITE), published: json(DEFAULT_SITE), publishedAt: new Date() },
      create: { id: "main", draft: json(DEFAULT_SITE), published: json(DEFAULT_SITE), publishedAt: new Date() },
    });
    console.log(reset ? "Reset site settings to defaults" : "Created site settings");
  }

  // Media
  const m = {
    harbour: await media("harbour-dispatch-board.svg", harbourBoard("#2142D9"), "Harbour dispatch board: runs on a timeline beside a live map"),
    harbourDriver: await media("harbour-driver-app.svg", phoneApp("#2142D9"), "Harbour driver app showing the next stop and a checklist"),
    harbourRun: await media("harbour-run-detail.svg", runDetail("#2142D9"), "Run detail: stops beside a map with the route driven so far", 1400, 1250),
    fieldnote: await media("fieldnote-inspection.svg", phoneApp("#4C7A12", "#E9EFDC"), "Fieldnote inspection checklist on a phone, with offline sync and photo notes"),
    quill: await media("quill-test-report.svg", quillReport("#D13E5F"), "Quill test report posted as a pull request comment"),
    tallyroom: await media("tallyroom-bookings.svg", bookingCalendar("#D9431F"), "Tallyroom weekly booking calendar with a checkout summary"),
    paperboat: await media("paperboat-tokens.svg", tokenTable("#0E8A7A"), "Paperboat design token table with colour swatches"),
  };

  const harbourBlocks: Block[] = [
    { id: id(), type: "heading", text: "The problem" },
    { id: id(), type: "paragraph", text: "Kestrel's dispatchers plan around 140 runs a day across regional Victoria. Before Harbour, a run lived in three places: a shared spreadsheet, the GPS vendor's portal and the dispatcher's head.\n\nWhen a truck fell behind, the first sign was usually a customer on the phone. Rebooking a drop meant editing the sheet, calling the driver and hoping the next shift noticed the change." },
    { id: id(), type: "heading", text: "What we built" },
    { id: id(), type: "paragraph", text: "One board that shows every run, driver and delivery window on a single timeline, with truck positions streamed in as they move. Late runs surface on their own, ranked by how many delivery windows they put at risk.\n\nDispatchers drag a drop from one run to another. The driver's app updates in place, and the customer gets a new arrival window by text without anyone picking up a phone." },
    {
      id: id(),
      type: "gallery",
      layout: "split",
      items: [
        { id: id(), mediaId: m.harbourDriver, caption: "The driver app shows one stop at a time and updates when dispatch moves a drop." },
        { id: id(), mediaId: m.harbourRun, caption: "Each run's route is redrawn as positions arrive; the part already driven turns dark." },
      ],
    },
    { id: id(), type: "heading", text: "Positions stay out of Postgres" },
    { id: id(), type: "paragraph", text: "Trucks report their position every five seconds. Writing each ping to the main database would have buried the tables dispatchers actually query, and almost nobody needs a ping from last Tuesday.\n\nPings go into short **Redis streams** that hold the last hour for each truck. Only the events that matter, a stop or a route change, are written to PostgreSQL for good." },
    {
      id: id(),
      type: "code",
      language: "ts",
      filename: "positions/record-ping.ts",
      highlight: "3-4",
      code: `// Positions are hot; stops are history.\nexport async function recordPing(ping: TruckPing) {\n  await redis.xadd(\`truck:\${ping.truckId}\`, "MAXLEN", "~", 720, "*",\n    "lat", ping.lat, "lng", ping.lng, "at", ping.at);\n\n  if (ping.event === "stop" || ping.event === "route_change") {\n    await db.insert(stops).values(toStop(ping));\n  }\n}`,
    },
    {
      id: id(),
      type: "flow",
      nodes: [
        { id: id(), title: "Trucks", note: "A position every 5 seconds", highlight: false },
        { id: id(), title: "Redis streams", note: "The last hour, per truck", highlight: true },
        { id: id(), title: "Dispatch board", note: "Live over WebSockets", highlight: false },
      ],
      branch: { from: 1, label: "Stops and route changes only", title: "PostgreSQL", note: "Runs, stops and history, kept for good" },
      caption: "Live positions never touch the main database.",
    },
    { id: id(), type: "heading", text: "Result" },
    { id: id(), type: "paragraph", text: "Kestrel retired the spreadsheet in the second month. Over the following quarter, calls about late deliveries dropped by roughly a third, and the early shift no longer starts with an hour on the phone." },
    { id: id(), type: "quote", text: "We used to find out a truck was late when the customer rang. Now we see it coming before the driver does.", author: "Dana Whitfield", role: "Operations Manager, Kestrel Freight" },
  ];

  const projects: Prisma.ProjectCreateInput[] = [
    {
      slug: "harbour",
      title: "Harbour",
      summary: "Dispatch board and live truck tracking for a regional freight operator.",
      intro: "A dispatch board and live tracking system that replaced a spreadsheet, a GPS vendor's portal and a lot of phone calls at Kestrel Freight.",
      client: "Kestrel Freight",
      year: 2025,
      role: "Lead engineer, on contract",
      team: "2 engineers, 1 designer",
      timeline: "7 months, 2025",
      stack: ["Next.js", "Node", "PostgreSQL", "Redis", "WebSockets"],
      tags: ["Logistics", "Real-time"],
      color: "#2142D9",
      cover: { connect: { id: m.harbour } },
      blocks: json(harbourBlocks),
      status: "PUBLISHED",
      featured: true,
      sortOrder: 0,
      publishedAt: new Date("2025-11-12"),
    },
    {
      slug: "fieldnote",
      title: "Fieldnote",
      summary: "An inspection app that works in basements and on roofs, then syncs when the signal comes back.",
      intro: "An offline-first inspection app for Brightwater Surveyors. Inspectors finish a whole building without signal; the report is waiting at the office when they get back to the car.",
      client: "Brightwater Surveyors",
      year: 2024,
      role: "Sole engineer",
      team: "1 engineer, 1 designer",
      timeline: "5 months, 2024",
      stack: ["React Native", "SQLite", "Node", "PostgreSQL"],
      tags: ["Mobile", "Offline-first"],
      color: "#B9D46C",
      cover: { connect: { id: m.fieldnote } },
      blocks: json([
        { id: id(), type: "heading", text: "The problem" },
        { id: id(), type: "paragraph", text: "Brightwater's inspectors spent their evenings retyping notes from paper forms. Photos lived on personal phones, and reports went out days after the visit." },
        { id: id(), type: "heading", text: "What we built" },
        { id: id(), type: "paragraph", text: "A phone app built around one checklist per building. Every answer and photo is saved on the device first, then synced in the background. The office sees a report the moment the inspector is back in range." },
        { id: id(), type: "image", mediaId: m.fieldnote, caption: "Checklists stay usable with no signal; photos queue for upload.", width: "wide" },
        { id: id(), type: "heading", text: "Sync without surprises" },
        { id: id(), type: "paragraph", text: "Two inspectors sometimes visit the same site. Each field records who changed it and when, and the server keeps the latest change per field rather than per report, so nobody's work disappears." },
        { id: id(), type: "callout", tone: "note", text: "The app never shows a spinner for saving. If it is on screen, it is on the device." },
      ] satisfies Block[]),
      status: "PUBLISHED",
      featured: true,
      sortOrder: 1,
      publishedAt: new Date("2024-09-02"),
    },
    {
      slug: "quill",
      title: "Quill",
      summary: "A GitHub Action that turns a wall of failing test output into a short, readable report.",
      intro: "An open-source GitHub Action that reads test results and posts a short, readable report on the pull request: what failed, where, and the line that broke.",
      client: "Open source",
      year: 2024,
      role: "Author and maintainer",
      team: "Solo, with community contributions",
      timeline: "Ongoing since 2024",
      stack: ["TypeScript", "GitHub Actions"],
      tags: ["Open source", "Developer tools"],
      color: "#F6B3C2",
      cover: { connect: { id: m.quill } },
      repoUrl: "https://github.com/",
      blocks: json([
        { id: id(), type: "heading", text: "Why it exists" },
        { id: id(), type: "paragraph", text: "CI logs are written for machines. When a test fails, people scroll through thousands of lines to find the one assertion that matters. Quill does the scrolling." },
        { id: id(), type: "heading", text: "How it works" },
        { id: id(), type: "paragraph", text: "It reads JUnit or TAP output, groups failures by file, and posts one comment per pull request that it updates on every run instead of adding new ones." },
        { id: id(), type: "code", language: "sh", filename: ".github/workflows/test.yml", highlight: "4-6", code: "# Add after your test step\n- run: npm test -- --reporter=junit\n\n- uses: ellismarr/quill@v2\n  with:\n    results: reports/junit.xml" },
        { id: id(), type: "image", mediaId: m.quill, caption: "One comment per pull request, updated in place.", width: "wide" },
      ] satisfies Block[]),
      status: "PUBLISHED",
      featured: true,
      sortOrder: 2,
      publishedAt: new Date("2024-04-18"),
    },
    {
      slug: "tallyroom",
      title: "Tallyroom",
      summary: "Bookings, memberships and payments for four climbing gyms, run from one front-desk screen.",
      intro: "Bookings, memberships and payments for Overhang Climbing's four gyms, built so the front desk can run a busy Saturday from one screen.",
      client: "Overhang Climbing",
      year: 2023,
      role: "Lead engineer",
      team: "2 engineers",
      timeline: "6 months, 2023",
      stack: ["Remix", "PostgreSQL", "Stripe"],
      tags: ["Payments", "Bookings"],
      color: "#EF5B3B",
      cover: { connect: { id: m.tallyroom } },
      blocks: json([
        { id: id(), type: "heading", text: "The problem" },
        { id: id(), type: "paragraph", text: "Overhang ran classes in one tool, memberships in another and took payments through a third. Staff reconciled them by hand every Monday." },
        { id: id(), type: "heading", text: "What we built" },
        { id: id(), type: "paragraph", text: "One system for classes, casual entry and memberships, with Stripe handling cards and direct debit. The front-desk view shows who is booked, who has paid and who is still waiver-pending." },
        { id: id(), type: "image", mediaId: m.tallyroom, caption: "Week view for a class schedule with a checkout summary.", width: "wide" },
        { id: id(), type: "facts", items: [ { id: id(), value: "4", label: "Gyms on one system" }, { id: id(), value: "1", label: "Front-desk screen" }, { id: id(), value: "0", label: "Spreadsheets on Monday" } ] },
      ] satisfies Block[]),
      status: "PUBLISHED",
      featured: true,
      sortOrder: 3,
      publishedAt: new Date("2023-10-05"),
    },
    {
      slug: "paperboat",
      title: "Paperboat",
      summary: "One set of design tokens shipped to Fennel Money's three web apps and two mobile apps.",
      intro: "A design-token pipeline that lets Fennel Money change a colour once and see it everywhere: three web apps, an iOS app and an Android app.",
      client: "Fennel Money",
      year: 2022,
      role: "Engineer",
      team: "1 engineer, 2 designers",
      timeline: "3 months, 2022",
      stack: ["Node", "Style Dictionary", "CI"],
      tags: ["Design systems"],
      color: "#8FD6C9",
      cover: { connect: { id: m.paperboat } },
      blocks: json([
        { id: id(), type: "heading", text: "The problem" },
        { id: id(), type: "paragraph", text: "Each of Fennel's apps had its own copy of the brand colours, and none of them matched." },
        { id: id(), type: "heading", text: "The pipeline" },
        {
          id: id(),
          type: "flow",
          nodes: [
            { id: id(), title: "Figma", note: "Designers edit tokens", highlight: false },
            { id: id(), title: "Token repo", note: "JSON, reviewed like code", highlight: true },
            { id: id(), title: "Web packages", note: "CSS variables and TypeScript", highlight: false },
          ],
          branch: { from: 1, label: "Same build, other targets", title: "iOS and Android", note: "Swift and Kotlin constants" },
          caption: "One pull request updates every platform.",
        },
      ] satisfies Block[]),
      status: "PUBLISHED",
      featured: false,
      sortOrder: 4,
      publishedAt: new Date("2022-08-20"),
    },
  ];

  for (const p of projects) {
    const exists = await db.project.findUnique({ where: { slug: p.slug } });
    if (!exists) {
      await db.project.create({ data: p });
      console.log(`Created project ${p.title}`);
    }
  }

  // Sample inbox messages
  if ((await db.message.count()) === 0) {
    await db.message.createMany({
      data: [
        { name: "Priya Raman", email: "priya@example.com", body: "Hi Ellis, we run a small courier business in Geelong and our dispatch is mostly WhatsApp groups. Could you help us build something like Harbour, but smaller? We'd want to start in the new year.", timing: "In 1 to 3 months", createdAt: new Date(Date.now() - 2 * 3600_000) },
        { name: "Tom Becker", email: "tom@example.com", body: "Saw Quill on GitHub. Would you be open to a paid feature: grouping flaky tests separately from real failures?", timing: "This month", status: "READ", readAt: new Date(Date.now() - 20 * 3600_000), createdAt: new Date(Date.now() - 26 * 3600_000) },
      ],
    });
    console.log("Added sample messages");
  }

  // Sample analytics so the dashboard has something to show. Delete from Settings > Data.
  if ((await db.pageView.count()) === 0) {
    const paths = ["/", "/", "/", "/work", "/work/harbour", "/work/harbour", "/work/fieldnote", "/work/quill", "/work/tallyroom", "/work/paperboat"];
    const refs = [null, null, null, "google.com", "github.com", "linkedin.com", "news.ycombinator.com", "t.co"];
    const countries = ["AU", "AU", "AU", "NZ", "US", "GB", "DE", "SG", null];
    const devices = ["desktop", "desktop", "mobile", "mobile", "tablet"];
    const rows: Prisma.PageViewCreateManyInput[] = [];
    let seed = 7;
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let d = 44; d >= 0; d--) {
      const day = new Date(Date.now() - d * 864e5);
      const weekday = day.getDay();
      const base = 18 + Math.round(14 * Math.sin((44 - d) / 6)) + (weekday === 0 || weekday === 6 ? -8 : 6) + (d < 10 ? 12 : 0);
      const views = Math.max(4, base + Math.round(rand() * 10));
      for (let i = 0; i < views; i++) {
        const t = new Date(day);
        t.setHours(Math.floor(rand() * 24), Math.floor(rand() * 60));
        rows.push({
          path: paths[Math.floor(rand() * paths.length)],
          referrer: refs[Math.floor(rand() * refs.length)],
          country: countries[Math.floor(rand() * countries.length)],
          device: devices[Math.floor(rand() * devices.length)],
          visitorId: `seed-${d}-${Math.floor(rand() * views * 0.6)}`,
          createdAt: t,
        });
      }
    }
    await db.pageView.createMany({ data: rows });
    console.log(`Added ${rows.length} sample page views`);
  }

  await db.activity.create({ data: { action: "Seeded the site", target: "Placeholder content" } });
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
