"use server";

import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { isLimited, limitKey, recordAttempt } from "@/lib/auth/rate-limit";
import { setupKeyProblem } from "@/lib/auth/setup-key";
import { assertUser, createSession, destroySession, markSessionVerified, readSession, requestMeta } from "@/lib/auth/session";
import { generateTotpSecret, otpauthUrl, verifyTotp } from "@/lib/auth/totp";
import { db } from "@/lib/db";
import { run } from "./_util";

export type LoginState = { step: "password" | "totp"; error?: string; email?: string };

const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { step: "password", error: "Enter your email and password.", email };

  const { ip } = await requestMeta();
  const key = limitKey("login", email, ip);
  if (await isLimited(key)) return { step: "password", error: "Too many attempts. Wait 15 minutes and try again.", email };

  const user = await db.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  await recordAttempt(key, ok && !!user);
  if (!user || !ok) return { step: "password", error: "That email and password don't match.", email };

  if (user.totpSecret) {
    await createSession(user.id, { verified: false });
    return { step: "totp", email };
  }
  await createSession(user.id, { verified: true });
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await logActivity(user.id, "Signed in");
  redirect("/admin");
}

export async function verifyLoginCode(_prev: LoginState, form: FormData): Promise<LoginState> {
  const session = await readSession();
  if (!session) return { step: "password", error: "Your sign-in timed out. Enter your password again." };
  if (session.verified) redirect("/admin");
  const code = String(form.get("code") ?? "");
  const key = limitKey("totp", session.userId);
  if (await isLimited(key)) return { step: "totp", error: "Too many attempts. Wait 15 minutes and try again." };
  const ok = !!session.user.totpSecret && verifyTotp(session.user.totpSecret, code);
  await recordAttempt(key, ok);
  if (!ok) return { step: "totp", error: "That code didn't work. Check your authenticator app and try the current code." };
  await markSessionVerified(session.id);
  await db.user.update({ where: { id: session.userId }, data: { lastLoginAt: new Date() } });
  await logActivity(session.userId, "Signed in", "With two-step code");
  redirect("/admin");
}

/** First run only: creates the owner account when nobody can sign in yet. */
export async function setupOwner(_prev: LoginState, form: FormData): Promise<LoginState> {
  if ((await db.user.count()) > 0) return { step: "password", error: "This site already has an owner. Sign in instead." };
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name) return { step: "password", error: "Add your name.", email };
  if (!z.string().email().safeParse(email).success) return { step: "password", error: "Enter a valid email address.", email };
  const { ip } = await requestMeta();
  const key = limitKey("setup", ip);
  if (await isLimited(key)) return { step: "password", error: "Too many attempts. Wait 15 minutes and try again.", email };
  const refused = setupKeyProblem(String(form.get("setupKey") ?? ""));
  if (refused) {
    await recordAttempt(key, false);
    return { step: "password", error: refused, email };
  }
  const problem = passwordProblem(password);
  if (problem) return { step: "password", error: problem, email };
  const user = await db.user.create({ data: { name, email, role: "OWNER", passwordHash: await hashPassword(password) } });
  await createSession(user.id, { verified: true });
  await logActivity(user.id, "Created the owner account");
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

export async function updateAccount(input: { name: string; email: string }) {
  return run(async () => {
    const user = await assertUser();
    const data = z.object({ name: z.string().trim().min(1, "Add your name").max(80), email: z.string().trim().toLowerCase().email("Enter a valid email address") }).parse(input);
    await db.user.update({ where: { id: user.id }, data });
    return null;
  });
}

export async function changePassword(input: { current: string; next: string }) {
  return run(async () => {
    const user = await assertUser();
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(input.current, row.passwordHash))) throw new Error("Your current password isn't right.");
    const problem = passwordProblem(input.next);
    if (problem) throw new Error(problem);
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.next) } });
    await db.session.deleteMany({ where: { userId: user.id, NOT: { id: user.sessionId } } });
    await logActivity(user.id, "Changed password", "Signed out other sessions");
    return null;
  });
}

export async function beginTwoFactor() {
  return run(async () => {
    const user = await assertUser();
    const secret = generateTotpSecret();
    await db.user.update({ where: { id: user.id }, data: { totpPending: secret } });
    const url = otpauthUrl(secret, user.email, "Portfolio admin");
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 220, color: { dark: "#14161b", light: "#ffffff" } });
    return { secret, qr };
  });
}

export async function confirmTwoFactor(code: string) {
  return run(async () => {
    const user = await assertUser();
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!row.totpPending || !verifyTotp(row.totpPending, code)) throw new Error("That code didn't match. Use the current code from your authenticator app.");
    await db.user.update({ where: { id: user.id }, data: { totpSecret: row.totpPending, totpPending: null } });
    await logActivity(user.id, "Turned on two-step sign-in");
    return null;
  });
}

export async function disableTwoFactor(password: string) {
  return run(async () => {
    const user = await assertUser();
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(password, row.passwordHash))) throw new Error("Your password isn't right.");
    await db.user.update({ where: { id: user.id }, data: { totpSecret: null, totpPending: null } });
    await logActivity(user.id, "Turned off two-step sign-in");
    return null;
  });
}

export async function revokeSession(id: string) {
  return run(async () => {
    const user = await assertUser();
    await db.session.deleteMany({ where: { id, userId: user.id, NOT: { id: user.sessionId } } });
    return null;
  });
}

export async function createUser(input: { name: string; email: string; password: string; role: "OWNER" | "EDITOR" }) {
  return run(async () => {
    const owner = await assertUser("OWNER");
    const data = z
      .object({ name: z.string().trim().min(1, "Add a name").max(80), email: z.string().trim().toLowerCase().email("Enter a valid email address"), password: z.string(), role: z.enum(["OWNER", "EDITOR"]) })
      .parse(input);
    const problem = passwordProblem(data.password);
    if (problem) throw new Error(`Temporary password: ${problem}`);
    if (await db.user.findUnique({ where: { email: data.email } })) throw new Error("Someone with that email already has an account.");
    const user = await db.user.create({ data: { name: data.name, email: data.email, role: data.role, passwordHash: await hashPassword(data.password) } });
    await logActivity(owner.id, "Added a team member", user.email);
    return { id: user.id };
  });
}

export async function removeUser(id: string) {
  return run(async () => {
    const owner = await assertUser("OWNER");
    if (id === owner.id) throw new Error("You can't remove your own account.");
    const owners = await db.user.count({ where: { role: "OWNER" } });
    const target = await db.user.findUniqueOrThrow({ where: { id } });
    if (target.role === "OWNER" && owners <= 1) throw new Error("The site needs at least one owner.");
    await db.user.delete({ where: { id } });
    await logActivity(owner.id, "Removed a team member", target.email);
    return null;
  });
}
