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

const SOURCES: [RegExp, string][] = [
  [/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave|startpage|qwant)\./, "Search"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)github\.com$/, "GitHub"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "X"],
  [/(^|\.)news\.ycombinator\.com$/, "Hacker News"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)(facebook\.com|instagram\.com|threads\.net|bsky\.app|mastodon\.social)$/, "Social"],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)$/, "Email"],
  [/(^|\.)(chatgpt\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/, "AI assistants"],
];

/** Groups a visit by where it came from: a campaign tag wins, then the referring site, else Direct. */
export function classifySource(refHost: string | null, utmSource?: string | null) {
  const tag = utmSource?.trim().toLowerCase();
  if (tag) {
    for (const [re, label] of SOURCES) if (re.test(`${tag}.com`) || re.test(tag)) return label;
    return tag.slice(0, 40).replace(/^./, (c) => c.toUpperCase());
  }
  if (!refHost) return "Direct";
  for (const [re, label] of SOURCES) if (re.test(refHost)) return label;
  return "Other sites";
}

export const EVENT_NAMES = ["email", "outbound", "download"] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export function isViewId(v: unknown): v is string {
  return typeof v === "string" && /^[a-f0-9-]{16,40}$/i.test(v);
}
