"use server";

import { revalidatePath } from "next/cache";
import { assertUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { run } from "./_util";

export async function updateMessage(id: string, patch: { status?: "NEW" | "READ" | "ARCHIVED" | "SPAM"; starred?: boolean }) {
  return run(async () => {
    await assertUser();
    await db.message.update({
      where: { id },
      data: { ...patch, ...(patch.status === "READ" ? { readAt: new Date() } : {}) },
    });
    revalidatePath("/admin", "layout");
    return null;
  });
}

export async function deleteMessage(id: string) {
  return run(async () => {
    await assertUser();
    await db.message.delete({ where: { id } });
    revalidatePath("/admin", "layout");
    return null;
  });
}

export async function emptySpam() {
  return run(async () => {
    await assertUser();
    const r = await db.message.deleteMany({ where: { status: "SPAM" } });
    revalidatePath("/admin", "layout");
    return { deleted: r.count };
  });
}
