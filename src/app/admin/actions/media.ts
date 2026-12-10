"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getDraftSite, TAGS } from "@/lib/site/store";
import { canOptimise, optimiseImage, renameForMime } from "@/lib/images";
import { ALLOWED_TYPES, deleteStored, readLocal, storeLocal } from "@/lib/storage";
import type { Media } from "@/generated/prisma/client";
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
  const posts = await db.post.findMany({ select: { title: true, blocks: true, coverId: true } });
  for (const p of posts) {
    if (p.coverId === id) uses.push(`Cover of the note ${p.title}`);
    if (JSON.stringify(p.blocks).includes(`"${id}"`)) uses.push(`Inside the note ${p.title}`);
  }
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

/** Records a file the browser uploaded straight to Vercel Blob, then cleans it up like a local upload. */
export async function registerBlobMedia(input: z.input<typeof BlobInput>) {
  return run(async () => {
    const user = await assertUser();
    const d = BlobInput.parse(input);
    let row = await db.media.create({
      data: { url: d.url, pathname: d.pathname, driver: "vercel-blob", filename: d.filename, mimeType: d.contentType, size: d.size, width: d.width, height: d.height },
    });
    if (canOptimise(row.mimeType)) row = (await optimiseStored(row).catch(() => null))?.row ?? row;
    await logActivity(user.id, "Uploaded a file", d.filename);
    revalidatePath("/admin/media");
    return toMediaDTO(row);
  });
}

async function readStored(m: Media) {
  if (m.driver === "vercel-blob") {
    const res = await fetch(m.url, { signal: AbortSignal.timeout(20000) });
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  }
  return readLocal(m.pathname);
}

/** Optimises one stored image in place: replaces the file when that saves space, and adds a blurred preview. */
async function optimiseStored(m: Media) {
  const buf = await readStored(m);
  if (!buf) return null;
  const o = await optimiseImage(buf, m.mimeType);
  if (!o.changed) {
    const row = await db.media.update({ where: { id: m.id }, data: { blurData: o.blurData, optimizedAt: new Date(), width: o.width ?? m.width, height: o.height ?? m.height } });
    return { row, saved: 0 };
  }
  const filename = renameForMime(m.filename, o.mime);
  let stored: { url: string; pathname: string; driver: string };
  if (m.driver === "vercel-blob") {
    const { put } = await import("@vercel/blob");
    const blob = await put(renameForMime(m.pathname, o.mime), o.buf, { access: "public", contentType: o.mime, addRandomSuffix: true });
    stored = { url: blob.url, pathname: blob.pathname, driver: "vercel-blob" };
  } else {
    stored = await storeLocal(o.buf, filename, o.mime);
  }
  const row = await db.media.update({
    where: { id: m.id },
    data: { ...stored, filename, mimeType: o.mime, size: o.buf.length, width: o.width, height: o.height, blurData: o.blurData, originalSize: m.originalSize ?? o.originalSize, optimizedAt: new Date() },
  });
  await deleteStored(m);
  return { row, saved: Math.max(0, m.size - o.buf.length) };
}

/** How many images haven't been through the clean-up yet. */
export async function unoptimisedCount() {
  await assertUser();
  return db.media.count({ where: { optimizedAt: null, mimeType: { in: ["image/jpeg", "image/png", "image/webp", "image/avif"] } } });
}

/** Runs the upload clean-up over images added before it existed. */
export async function optimiseExistingMedia() {
  return run(async () => {
    const user = await assertUser();
    const rows = await db.media.findMany({ where: { optimizedAt: null, mimeType: { in: ["image/jpeg", "image/png", "image/webp", "image/avif"] } }, take: 60 });
    let done = 0;
    let saved = 0;
    let failed = 0;
    for (const m of rows) {
      const r = await optimiseStored(m).catch(() => null);
      if (r) {
        done++;
        saved += r.saved;
      } else failed++;
    }
    await logActivity(user.id, "Optimised images", `${done} ${done === 1 ? "image" : "images"}`);
    revalidateTag(TAGS.media, { expire: 0 });
    revalidateTag(TAGS.projects, { expire: 0 });
    revalidateTag(TAGS.posts, { expire: 0 });
    revalidatePath("/admin/media");
    return { done, saved, failed, remaining: await db.media.count({ where: { optimizedAt: null, mimeType: { in: ["image/jpeg", "image/png", "image/webp", "image/avif"] } } }) - failed };
  });
}
