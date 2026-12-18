import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";

export const SESSION_COOKIE = "pf_session";
const SESSION_DAYS = 30;
const PENDING_MINUTES = 10;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null;
  const userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
  return { ip, userAgent };
}

export async function createSession(userId: string, opts: { verified: boolean }) {
  const token = randomBytes(32).toString("base64url");
  const { ip, userAgent } = await requestMeta();
  const expiresAt = new Date(Date.now() + (opts.verified ? SESSION_DAYS * 864e5 : PENDING_MINUTES * 6e4));
  await db.session.create({ data: { tokenHash: hashToken(token), userId, verified: opts.verified, expiresAt, ip, userAgent } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** The session behind the current cookie, verified or not. Cached per request. */
export const readSession = cache(async () => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  if (session.verified && Date.now() - session.lastSeenAt.getTime() > 5 * 6e4) {
    // Bookkeeping only, so it runs once the response is on its way. The session may be gone by then.
    after(() => db.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {}));
  }
  return session;
});

export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session || !session.verified) return null;
  const { passwordHash: _p, totpSecret: _t, totpPending: _tp, ...user } = session.user;
  return { ...user, twoFactor: !!session.user.totpSecret, sessionId: session.id };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Use at the top of admin pages. Sends signed-out visitors to the sign-in page. */
export async function requireUser(role?: Role) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (role === "OWNER" && user.role !== "OWNER") redirect("/admin");
  return user;
}

/** Use at the top of every server action. Throws instead of redirecting so the caller can show an error. */
export async function assertUser(role?: Role) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Your session has ended. Sign in again to continue.");
  if (role === "OWNER" && user.role !== "OWNER") throw new Error("Only the site owner can do this.");
  return user;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

export async function markSessionVerified(sessionId: string) {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.session.update({ where: { id: sessionId }, data: { verified: true, expiresAt } });
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    jar.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
  }
}
