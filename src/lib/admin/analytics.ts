import "server-only";
import { db } from "@/lib/db";

export type DayPoint = { date: string; views: number; visitors: number };

function since(days: number, offset = 0) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days + 1 - offset);
  return d;
}

/**
 * Daily views and visitors for the period, its totals, and the totals of the period before it.
 * Visitor ids are reset every day (see dailyVisitorId), so nobody is counted on two days and the
 * period totals are simply the daily ones added up.
 */
export async function traffic(days: number) {
  const from = since(days);
  const prev = since(days, days);
  const rows = await db.$queryRaw<{ day: string; views: number; visitors: number }[]>`
    SELECT to_char(day, 'YYYY-MM-DD') AS day, sum(n)::int AS views, count(*)::int AS visitors
    FROM (SELECT "createdAt"::date AS day, count(*) AS n FROM "PageView" WHERE "createdAt" >= ${prev} GROUP BY 1, "visitorId") AS per_visitor
    GROUP BY per_visitor.day`;
  const map = new Map(rows.map((r) => [r.day, r]));
  const period = (start: Date): DayPoint[] =>
    Array.from({ length: days }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const date = d.toISOString().slice(0, 10);
      return { date, views: map.get(date)?.views ?? 0, visitors: map.get(date)?.visitors ?? 0 };
    });
  const series = period(from);
  const before = period(prev);
  const sum = (points: DayPoint[], key: "views" | "visitors") => points.reduce((n, p) => n + p[key], 0);
  return { series, totals: { views: sum(series, "views"), visitors: sum(series, "visitors"), prevViews: sum(before, "views"), prevVisitors: sum(before, "visitors") } };
}

export type Ranked = { label: string; value: number };

/** The most viewed pages. */
export async function topPaths(days: number, limit = 8): Promise<Ranked[]> {
  const rows = await db.pageView.groupBy({ by: ["path"], where: { createdAt: { gte: since(days) } }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: limit });
  return rows.map((r) => ({ label: r.path, value: r._count._all }));
}

const DIMENSIONS = { pages: 10, referrers: 8, countries: 8, devices: 3, sources: 8, campaigns: 6 } as const;

/** Every ranked list on the analytics page, counted in one pass over the views. */
export async function breakdowns(days: number) {
  const from = since(days);
  const rows = await db.$queryRaw<{ dim: keyof typeof DIMENSIONS; label: string; value: number }[]>`
    WITH counted AS (
      SELECT CASE
               WHEN GROUPING("path") = 0 THEN 'pages' WHEN GROUPING("referrer") = 0 THEN 'referrers'
               WHEN GROUPING("country") = 0 THEN 'countries' WHEN GROUPING("device") = 0 THEN 'devices'
               WHEN GROUPING("source") = 0 THEN 'sources' ELSE 'campaigns'
             END AS dim,
             COALESCE("path", "referrer", "country", "device", "source", "campaign") AS label,
             count(*)::int AS value
      FROM "PageView" WHERE "createdAt" >= ${from}
      GROUP BY GROUPING SETS (("path"), ("referrer"), ("country"), ("device"), ("source"), ("campaign"))
    ), ranked AS (
      SELECT *, row_number() OVER (PARTITION BY dim ORDER BY value DESC, label) AS rank FROM counted WHERE label IS NOT NULL
    )
    SELECT dim, label, value FROM ranked WHERE rank <= 10 ORDER BY dim, rank`;
  const pick = (dim: keyof typeof DIMENSIONS): Ranked[] => rows.filter((r) => r.dim === dim).slice(0, DIMENSIONS[dim]).map(({ label, value }) => ({ label, value }));
  return { pages: pick("pages"), referrers: pick("referrers"), countries: pick("countries"), devices: pick("devices"), sources: pick("sources"), campaigns: pick("campaigns") };
}

export function delta(cur: number, prev: number) {
  if (!prev) return cur ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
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
