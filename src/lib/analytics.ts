import "server-only";
import { createHash } from "node:crypto";

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch/i;

export function isBot(ua: string | null) {
  return !ua || BOT.test(ua);
}

export function deviceOf(ua: string | null) {
  if (!ua) return "desktop";
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}

/** A visitor id that changes every day and cannot be traced back to an IP address. */
export function dailyVisitorId(ip: string | null, ua: string | null, day = new Date()) {
  const salt = process.env.ANALYTICS_SALT || "portfolio";
  const date = day.toISOString().slice(0, 10);
  return createHash("sha256").update(`${salt}|${date}|${ip ?? ""}|${ua ?? ""}`).digest("hex").slice(0, 20);
}

export function referrerHost(referrer: string | null | undefined, ownHost: string | null) {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (!host || (ownHost && host === ownHost.replace(/^www\./, "").split(":")[0])) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export function cleanPath(path: unknown) {
  if (typeof path !== "string" || !path.startsWith("/")) return null;
  if (path.startsWith("/admin") || path.startsWith("/api")) return null;
  return path.split("?")[0].split("#")[0].slice(0, 200) || "/";
}
