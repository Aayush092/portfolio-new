import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/*
 * Spam checks for the contact form. Obvious bots (the hidden field, a forged or missing form
 * token, a form sent within seconds) are dropped silently. Everything else is scored: a message
 * that scores 5 or more is kept in the inbox's Spam folder with its reasons, and no email goes out,
 * so a false positive is never lost.
 */

const secret = () => process.env.CONTACT_SECRET || process.env.ANALYTICS_SALT || "portfolio";
const MIN_SECONDS = 3;
const MAX_AGE_MS = 2 * 3600 * 1000;
export const SPAM_THRESHOLD = 5;

/** A timestamp signed by the server, handed to the form when it opens. */
export function issueFormToken(now = Date.now()) {
  const ts = String(now);
  return `${ts}.${createHmac("sha256", secret()).update(ts).digest("base64url")}`;
}

/** Seconds the form was open, or null when the token is missing, forged or stale. */
export function formSeconds(token: string, now = Date.now()) {
  const [ts, sig] = token.split(".");
  if (!ts || !sig || !/^\d+$/.test(ts)) return null;
  const expected = createHmac("sha256", secret()).update(ts).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const age = now - Number(ts);
  if (age < 0 || age > MAX_AGE_MS) return null;
  return age / 1000;
}

export const tooFast = (seconds: number) => seconds < MIN_SECONDS;

export function bodyHash(body: string) {
  return createHash("sha256").update(body.toLowerCase().replace(/\s+/g, " ").trim()).digest("hex").slice(0, 32);
}

const PHRASES = [
  "seo service",
  "backlink",
  "guest post",
  "rank your website",
  "first page of google",
  "increase your traffic",
  "web traffic",
  "crypto",
  "bitcoin",
  "forex",
  "casino",
  "viagra",
  "loan offer",
  "investment opportunity",
  "whatsapp me",
  "telegram me",
  "dear sir/madam",
  "lead generation",
  "outsourcing partner",
];

const DISPOSABLE = ["mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com"];

export type SpamInput = { name: string; email: string; body: string };
export type SpamVerdict = { score: number; reasons: string[] };

export function scoreMessage(m: SpamInput, ctx: { blockedWords: string[]; repeats: number }): SpamVerdict {
  const reasons: string[] = [];
  let score = 0;
  const add = (n: number, why: string) => {
    score += n;
    reasons.push(why);
  };
  const text = `${m.name}\n${m.body}`.toLowerCase();

  const links = (m.body.match(/https?:\/\/|www\./gi) ?? []).length;
  if (links >= 3) add(3, `${links} links`);
  else if (links >= 1 && m.body.length < 80) add(2, "A link in a very short message");
  if (/\[url=|<a\s+href|\[link=/i.test(m.body)) add(3, "Link markup");
  if (/https?:\/\/|www\./i.test(m.name)) add(3, "A link in the name");

  const blocked = ctx.blockedWords.map((w) => w.trim().toLowerCase()).filter(Boolean).filter((w) => text.includes(w));
  if (blocked.length) add(Math.min(6, blocked.length * 3), `Blocked words: ${blocked.slice(0, 4).join(", ")}`);

  const phrases = PHRASES.filter((p) => text.includes(p));
  if (phrases.length) add(Math.min(6, phrases.length * 2), `Sales phrases: ${phrases.slice(0, 3).join(", ")}`);

  const domain = m.email.split("@")[1]?.toLowerCase() ?? "";
  if (DISPOSABLE.includes(domain)) add(2, "Throwaway email address");

  const letters = m.body.replace(/[^a-z]/gi, "");
  if (letters.length > 40 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6) add(1, "Mostly capitals");

  if (ctx.repeats > 0) add(3, ctx.repeats === 1 ? "Same message sent before" : `Same message sent ${ctx.repeats} times before`);

  return { score, reasons };
}
