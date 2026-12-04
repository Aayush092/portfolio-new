import { cleanPath, dailyVisitorId, deviceOf, isBot, referrerHost } from "@/lib/analytics";
import { db } from "@/lib/db";
import { getPublishedSite } from "@/lib/site/store";

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent");
  if (isBot(ua)) return new Response(null, { status: 204 });

  const site = await getPublishedSite();
  if (!site.features.analytics) return new Response(null, { status: 204 });

  let body: { path?: unknown; referrer?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const path = cleanPath(body.path);
  if (!path) return new Response(null, { status: 204 });

  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim() || null;
  const country = req.headers.get("x-vercel-ip-country") || null;
  await db.pageView
    .create({
      data: {
        path,
        referrer: referrerHost(typeof body.referrer === "string" ? body.referrer : null, req.headers.get("host")),
        country,
        device: deviceOf(ua),
        visitorId: dailyVisitorId(ip, ua),
      },
    })
    .catch(() => {});
  return new Response(null, { status: 204 });
}
