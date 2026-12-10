import "server-only";
import { db } from "@/lib/db";

export type DayPoint = { date: string; views: number; visitors: number };

function since(days: number, offset = 0) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days + 1 - offset);
  return d;
}

export async function trafficSeries(days: number): Promise<DayPoint[]> {
  const from = since(days);
  const rows = await db.$queryRaw<{ day: string; views: number; visitors: number }[]>`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
           count(*)::int AS views,
           count(DISTINCT "visitorId")::int AS visitors
    FROM "PageView"
    WHERE "createdAt" >= ${from}
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((r) => [r.day, r]));
  const out: DayPoint[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setUTCDate(from.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const r = map.get(key);
    out.push({ date: key, views: r?.views ?? 0, visitors: r?.visitors ?? 0 });
  }
  return out;
}

export async function periodTotals(days: number) {
  const now = since(days);
  const prev = since(days, days);
  const [cur, before] = await Promise.all([
    db.$queryRaw<{ views: number; visitors: number }[]>`SELECT count(*)::int AS views, count(DISTINCT "visitorId")::int AS visitors FROM "PageView" WHERE "createdAt" >= ${now}`,
    db.$queryRaw<{ views: number; visitors: number }[]>`SELECT count(*)::int AS views, count(DISTINCT "visitorId")::int AS visitors FROM "PageView" WHERE "createdAt" >= ${prev} AND "createdAt" < ${now}`,
  ]);
  return { views: cur[0]?.views ?? 0, visitors: cur[0]?.visitors ?? 0, prevViews: before[0]?.views ?? 0, prevVisitors: before[0]?.visitors ?? 0 };
}

async function top(column: "path" | "referrer" | "country" | "device", days: number, limit: number) {
  const from = since(days);
  const rows = await db.pageView.groupBy({
    by: [column],
    where: { createdAt: { gte: from }, ...(column !== "path" ? { [column]: { not: null } } : {}) },
    _count: { _all: true },
    orderBy: { _count: { [column]: "desc" } },
    take: limit,
  });
  return rows.map((r) => ({ label: String((r as Record<string, unknown>)[column] ?? ""), value: r._count._all }));
}

export const topPaths = (days: number, limit = 8) => top("path", days, limit);
export const topReferrers = (days: number, limit = 8) => top("referrer", days, limit);
export const topCountries = (days: number, limit = 8) => top("country", days, limit);
export const deviceSplit = (days: number) => top("device", days, 3);

export function delta(cur: number, prev: number) {
  if (!prev) return cur ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

export const topSources = (days: number, limit = 8) => topBy("source", days, limit);
export const topCampaigns = (days: number, limit = 6) => topBy("campaign", days, limit);

async function topBy(column: "source" | "campaign", days: number, limit: number) {
  const from = since(days);
  const rows = await db.pageView.groupBy({
    by: [column],
    where: { createdAt: { gte: from }, [column]: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { [column]: "desc" } },
    take: limit,
  });
  return rows.map((r) => ({ label: String((r as Record<string, unknown>)[column] ?? ""), value: r._count._all }));
}

export type EngagementRow = { path: string; views: number; depth: number | null; finished: number | null; seconds: number | null };

/** How case studies and notes are read: average depth, share read to the end, typical time. */
export async function readingEngagement(days: number): Promise<EngagementRow[]> {
  const from = since(days);
  return db.$queryRaw<EngagementRow[]>`
    SELECT "path",
           count(*)::int AS views,
           round(avg("depth") FILTER (WHERE "depth" IS NOT NULL))::int AS depth,
           round(100.0 * avg(CASE WHEN "depth" >= 90 THEN 1 ELSE 0 END) FILTER (WHERE "depth" IS NOT NULL))::int AS finished,
           round(percentile_cont(0.5) WITHIN GROUP (ORDER BY "seconds") FILTER (WHERE "seconds" IS NOT NULL))::int AS seconds
    FROM "PageView"
    WHERE "createdAt" >= ${from} AND ("path" LIKE '/work/%' OR "path" LIKE '/notes/%')
    GROUP BY "path"
    ORDER BY views DESC
    LIMIT 12`;
}

export async function engagementTotals(days: number) {
  const from = since(days);
  const [r] = await db.$queryRaw<{ measured: number; engaged: number; depth: number | null }[]>`
    SELECT count(*) FILTER (WHERE "seconds" IS NOT NULL)::int AS measured,
           count(*) FILTER (WHERE "seconds" >= 30 OR "depth" >= 75)::int AS engaged,
           round(avg("depth") FILTER (WHERE "depth" IS NOT NULL))::int AS depth
    FROM "PageView" WHERE "createdAt" >= ${from}`;
  return { measured: r?.measured ?? 0, engaged: r?.engaged ?? 0, depth: r?.depth ?? null };
}

/** Clicks that show intent: email, links out (by site) and downloads. */
export async function intentClicks(days: number) {
  const from = since(days);
  const rows = await db.event.groupBy({ by: ["name", "target"], where: { createdAt: { gte: from } }, _count: { _all: true }, orderBy: { _count: { name: "desc" } }, take: 12 });
  return rows.map((r) => ({
    label: r.name === "email" ? "Email links" : r.name === "download" ? `Downloads${r.target ? `: ${r.target}` : ""}` : r.target || "Other sites",
    value: r._count._all,
  }));
}
