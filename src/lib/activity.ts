import "server-only";
import { db } from "@/lib/db";

export async function logActivity(userId: string | null, action: string, target = "") {
  await db.activity.create({ data: { userId, action: action.slice(0, 120), target: target.slice(0, 200) } }).catch(() => {});
}
