"use server";

import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { run } from "./_util";

export async function clearAnalytics() {
  return run(async () => {
    const user = await assertUser("OWNER");
    const r = await db.pageView.deleteMany({});
    await logActivity(user.id, "Cleared analytics", `${r.count} page views`);
    return { deleted: r.count };
  });
}
