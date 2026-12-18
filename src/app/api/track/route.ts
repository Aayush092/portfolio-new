import { after } from "next/server";
import { classifySource, cleanPath, dailyVisitorId, deviceOf, EVENT_NAMES, isBot, isViewId, referrerHost, type EventName } from "@/lib/analytics";
import { db } from "@/lib/db";
import { getPublishedSite } from "@/lib/site/store";
import { throttled } from "@/lib/throttle";

type Body = {
  type?: unknown;
  path?: unknown;
  referrer?: unknown;
  viewId?: unknown;
  utm?: { source?: unknown; campaign?: unknown };
  depth?: unknown;
  seconds?: unknown;
  name?: unknown;
  target?: unknown;
};

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null);

/**
 * Anonymous analytics: page views, how far they were read, and clicks that show intent. The page
 * never uses the answer, so rows are written after it is sent.
 */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent");
  if (isBot(ua)) return new Response(null, { status: 204 });

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const path = cleanPath(body.path);
  if (!path) return new Response(null, { status: 204 });

  const site = await getPublishedSite();
  if (!site.features.analytics) return new Response(null, { status: 204 });
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim() || null;
  // Counted per address, not per visitor id: a script can change its user agent on every request.
  if (throttled(`track|${ip}`, 120, 60_000)) return new Response(null, { status: 429 });
  const visitorId = dailyVisitorId(ip, ua);

  if (body.type === "engage") {
    // The page reports how far it was read and for how long when it closes. Only the furthest
    // point counts, and only for a view from the last two hours.
    const depth = int(body.depth, 0, 100);
    const seconds = int(body.seconds, 0, 3600);
    if (isViewId(body.viewId) && (depth !== null || seconds !== null)) {
      const viewId = body.viewId;
      after(() => db.$executeRaw`UPDATE "PageView" SET "depth" = GREATEST(COALESCE("depth", 0), ${depth ?? 0}), "seconds" = GREATEST(COALESCE("seconds", 0), ${seconds ?? 0}) WHERE "viewId" = ${viewId} AND "createdAt" > now() - interval '2 hours'`.catch(() => {}));
    }
    return new Response(null, { status: 204 });
  }

  if (body.type === "event") {
    const name = EVENT_NAMES.includes(body.name as EventName) ? (body.name as EventName) : null;
    if (name) after(() => db.event.create({ data: { name, path, target: str(body.target, 120), visitorId } }).catch(() => {}));
    return new Response(null, { status: 204 });
  }

  const refHost = referrerHost(typeof body.referrer === "string" ? body.referrer : null, req.headers.get("host"));
  const data = {
    path,
    referrer: refHost,
    country: req.headers.get("x-vercel-ip-country") || null,
    device: deviceOf(ua),
    visitorId,
    viewId: isViewId(body.viewId) ? body.viewId : null,
    source: classifySource(refHost, str(body.utm?.source, 60)),
    campaign: str(body.utm?.campaign, 80),
  };
  after(() => db.pageView.create({ data }).catch(() => {}));
  return new Response(null, { status: 204 });
}
