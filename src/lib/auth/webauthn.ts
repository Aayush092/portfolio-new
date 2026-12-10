import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

/*
 * Passkey (WebAuthn) plumbing shared by registration and sign-in.
 *
 * The relying party is the host the admin is open on, so passkeys work on localhost, preview
 * deployments and the real domain alike (a passkey only ever works on the host it was made on).
 * Challenges live in the database and are referenced by an HttpOnly cookie; each is single-use
 * and expires after five minutes, so a captured response can never be replayed.
 */

const COOKIE = "pf_wa";
const TTL_MS = 5 * 60 * 1000;

export async function relyingParty() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const hostname = host.replace(/:\d+$/, "");
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");
  const proto = (h.get("x-forwarded-proto")?.split(",")[0].trim() || (local ? "http" : "https")) as "http" | "https";
  return { rpID: hostname, origin: `${proto}://${host}` };
}

export async function saveChallenge(challenge: string, purpose: "register" | "login", userId?: string) {
  const row = await db.authChallenge.create({ data: { challenge, purpose, userId: userId ?? null, expiresAt: new Date(Date.now() + TTL_MS) } });
  const jar = await cookies();
  jar.set(COOKIE, row.id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: TTL_MS / 1000 });
  if (Math.random() < 0.1) await db.authChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
}

/** Returns the pending challenge for this browser and deletes it, so it can only be used once. */
export async function takeChallenge(purpose: "register" | "login", userId?: string) {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  jar.delete({ name: COOKIE, path: "/admin" });
  if (!id) return null;
  const row = await db.authChallenge.delete({ where: { id } }).catch(() => null);
  if (!row || row.purpose !== purpose || row.expiresAt < new Date()) return null;
  if (purpose === "register" && row.userId !== userId) return null;
  return row.challenge;
}

/** A friendly default name for a new passkey, from the browser it was made in. */
export function guessPasskeyName(ua: string | null) {
  if (!ua) return "Passkey";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android phone";
  if (/Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  return "Passkey";
}
