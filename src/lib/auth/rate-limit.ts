import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;

export function limitKey(...parts: (string | null | undefined)[]) {
  return createHash("sha256").update(parts.map((p) => (p ?? "").toLowerCase()).join("|")).digest("hex").slice(0, 32);
}

export async function isLimited(key: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const failures = await db.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } });
  return failures >= MAX_FAILURES;
}

export async function recordAttempt(key: string, success: boolean) {
  await db.loginAttempt.create({ data: { key, success } });
  if (Math.random() < 0.05) {
    await db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  }
}
