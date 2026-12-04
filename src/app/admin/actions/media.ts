"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getDraftSite, TAGS } from "@/lib/site/store";
import { ALLOWED_TYPES, deleteStored } from "@/lib/storage";
import { run } from "./_util";

export async function listMedia() {
  await assertUser();
  const rows = await db.media.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return rows.map(toMediaDTO);
}

const Patch = z.object({
  alt: z.string().max(300).optional(),
  caption: z.string().max(400).optional(),
  filename: z.string().trim().min(1).max(160).optional(),
  focalX: z.number().min(0).max(1).optional(),
  focalY: z.number().min(0).max(1).optional(),
});

export async function updateMedia(id: string, patch: z.input<typeof Patch>) {
  return run(async () => {
    await assertUser();
    const row = await db.media.update({ where: { id }, data: Patch.parse(patch) });
    revalidateTag(TAGS.media, { expire: 0 });
    return toMediaDTO(row);
  });
}

/** Where a file is used, so editors know what they'd break by deleting it. */
export async function mediaUsage(id: string) {
  await assertUser();
  const uses: string[] = [];
  const covers = await db.project.findMany({ where: { coverId: id }, select: { title: true } });
  covers.forEach((p) => uses.push(`Cover of ${p.title}`));
  const all = await db.project.findMany({ select: { title: true, blocks: true } });
  for (const p of all) if (JSON.stringify(p.blocks).includes(`"${id}"`)) uses.push(`Inside ${p.title}`);
  const site = await getDraftSite();
  if (site.profile.portraitId === id) uses.push("Profile portrait");
  if (site.profile.cvId === id) uses.push("CV download");
  if (site.seo.ogImageId === id) uses.push("Share image");
  return [...new Set(uses)];
}

export async function deleteMedia(id: string) {
  return run(async () => {
    const user = await assertUser();
    const row = await db.media.delete({ where: { id } });
    await deleteStored(row);
    await logActivity(user.id, "Deleted a file", row.filename);
    revalidateTag(TAGS.media, { expire: 0 });
    revalidateTag(TAGS.projects, { expire: 0 });
    revalidatePath("/admin/media");
    return null;
  });
}

const BlobInput = z.object({
  url: z.string().url().refine((u) => /\.public\.blob\.vercel-storage\.com\//.test(u), "Unexpected storage URL"),
  pathname: z.string().max(400),
  filename: z.string().max(200),
  contentType: z.string().refine((t) => t in ALLOWED_TYPES, "That file type isn't supported"),
  size: z.number().int().min(1),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
});

/** Records a file the browser uploaded straight to Vercel Blob. */
export async function registerBlobMedia(input: z.input<typeof BlobInput>) {
  return run(async () => {
    const user = await assertUser();
    const d = BlobInput.parse(input);
    const row = await db.media.create({
      data: { url: d.url, pathname: d.pathname, driver: "vercel-blob", filename: d.filename, mimeType: d.contentType, size: d.size, width: d.width, height: d.height },
    });
    await logActivity(user.id, "Uploaded a file", d.filename);
    revalidatePath("/admin/media");
    return toMediaDTO(row);
  });
}
