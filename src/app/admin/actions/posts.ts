"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { BlocksSchema, slugify } from "@/lib/content/blocks";
import { toPostDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/site/store";
import { run } from "./_util";

const PostInput = z.object({
  title: z.string().trim().min(1, "Add a title").max(140),
  slug: z
    .string()
    .trim()
    .min(1, "Add a URL slug")
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  excerpt: z.string().max(400),
  blocks: BlocksSchema,
  tags: z.array(z.string().trim().min(1).max(40)).max(12),
  coverId: z.string().max(40).nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  /** ISO date-time. In the future, a published note stays hidden until then. */
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  seoTitle: z.string().trim().max(120).transform((v) => v || null),
  seoDescription: z.string().trim().max(320).transform((v) => v || null),
});
export type PostInput = z.input<typeof PostInput>;

function bust(slug?: string) {
  revalidateTag(TAGS.posts, { expire: 0 });
  revalidatePath("/admin/notes");
  if (slug) revalidatePath(`/notes/${slug}`);
}

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = base || "note";
  let i = 2;
  while (await db.post.findFirst({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) } })) slug = `${base}-${i++}`;
  return slug;
}

export async function createPost() {
  const user = await assertUser();
  const post = await db.post.create({ data: { title: "Untitled note", slug: await uniqueSlug("untitled-note"), status: "DRAFT", blocks: [] } });
  await logActivity(user.id, "Started a note", post.title);
  bust();
  redirect(`/admin/notes/${post.id}`);
}

export async function savePost(id: string, input: PostInput) {
  return run(async () => {
    const user = await assertUser();
    const data = PostInput.parse(input);
    const [clash, current] = await Promise.all([
      db.post.findFirst({ where: { slug: data.slug, NOT: { id } }, select: { title: true } }),
      db.post.findUniqueOrThrow({ where: { id }, select: { slug: true, status: true, publishedAt: true } }),
    ]);
    if (clash) throw new Error(`The slug "${data.slug}" is already used by "${clash.title}".`);
    // Publishing without a date stamps it now; a draft keeps whatever date it had.
    const publishedAt = data.publishedAt ? new Date(data.publishedAt) : data.status === "PUBLISHED" ? (current.publishedAt ?? new Date()) : current.publishedAt;
    const updated = await db.post.update({
      where: { id },
      data: { ...data, blocks: data.blocks as unknown as Prisma.InputJsonValue, publishedAt },
      include: { cover: true },
    });
    const action = current.status !== data.status ? (data.status === "PUBLISHED" ? "Published a note" : "Unpublished a note") : "Edited a note";
    await logActivity(user.id, action, updated.title);
    bust(updated.slug);
    if (current.slug !== updated.slug) revalidatePath(`/notes/${current.slug}`);
    return toPostDTO(updated);
  });
}

export async function setPostStatus(id: string, status: "DRAFT" | "PUBLISHED") {
  return run(async () => {
    const user = await assertUser();
    const current = await db.post.findUniqueOrThrow({ where: { id } });
    const updated = await db.post.update({ where: { id }, data: { status, ...(status === "PUBLISHED" && !current.publishedAt ? { publishedAt: new Date() } : {}) } });
    await logActivity(user.id, status === "PUBLISHED" ? "Published a note" : "Unpublished a note", updated.title);
    bust(updated.slug);
    return null;
  });
}

export async function deletePost(id: string) {
  return run(async () => {
    const user = await assertUser();
    const p = await db.post.delete({ where: { id } });
    await logActivity(user.id, "Deleted a note", p.title);
    bust(p.slug);
    return null;
  });
}

export async function suggestPostSlug(title: string, id: string) {
  await assertUser();
  return uniqueSlug(slugify(title), id);
}
