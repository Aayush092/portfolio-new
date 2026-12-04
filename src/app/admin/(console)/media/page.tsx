import type { Metadata } from "next";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { requireUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Media" };

export default async function MediaPage() {
  await requireUser();
  const rows = await db.media.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return <MediaLibrary initial={rows.map(toMediaDTO)} />;
}
