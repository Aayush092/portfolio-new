import type { Metadata } from "next";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { requireUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Media" };

export default async function MediaPage() {
  await requireUser();
  const [rows, unoptimised] = await Promise.all([
    db.media.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.media.count({ where: { optimizedAt: null, mimeType: { in: ["image/jpeg", "image/png", "image/webp", "image/avif"] } } }),
  ]);
  return <MediaLibrary initial={rows.map(toMediaDTO)} unoptimised={unoptimised} />;
}
