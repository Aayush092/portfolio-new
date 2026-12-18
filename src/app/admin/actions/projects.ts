"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { BlocksSchema, slugify } from "@/lib/content/blocks";
import { toProjectDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/site/store";
import { run } from "./_util";

const optionalUrl = z
  .string()
  .trim()
  .max(400)
  .refine((v) => !v || /^https?:\/\//i.test(v), "Links must start with http:// or https://")
  .transform((v) => v || null);

const ProjectInput = z.object({
  title: z.string().trim().min(1, "Add a title").max(120),
  slug: z
    .string()
    .trim()
    .min(1, "Add a URL slug")
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  summary: z.string().max(300),
  intro: z.string().max(1200),
  client: z.string().max(120),
  year: z.number().int().min(1990).max(2100).nullable(),
  role: z.string().max(120),
  team: z.string().max(160),
  timeline: z.string().max(120),
  stack: z.array(z.string().trim().min(1).max(40)).max(20),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  coverId: z.string().max(40).nullable(),
  blocks: BlocksSchema,
  status: z.enum(["DRAFT", "PUBLISHED"]),
  featured: z.boolean(),
  liveUrl: optionalUrl,
  repoUrl: optionalUrl,
  seoTitle: z.string().trim().max(120).transform((v) => v || null),
  seoDescription: z.string().trim().max(320).transform((v) => v || null),
});
export type ProjectInput = z.input<typeof ProjectInput>;

function bust() {
  revalidateTag(TAGS.projects, { expire: 0 });
  revalidatePath("/admin/projects");
}

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = base || "project";
  let i = 2;
  while (await db.project.findFirst({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) } })) slug = `${base}-${i++}`;
  return slug;
}

export async function createProject() {
  const user = await assertUser();
  const last = await db.project.findFirst({ orderBy: { sortOrder: "desc" } });
  const project = await db.project.create({
    data: { title: "Untitled project", slug: await uniqueSlug("untitled-project"), status: "DRAFT", sortOrder: (last?.sortOrder ?? 0) + 1, featured: true, color: "#2142D9", blocks: [] },
  });
  await logActivity(user.id, "Created a project", project.title);
  bust();
  redirect(`/admin/projects/${project.id}`);
}

export async function saveProject(id: string, input: ProjectInput) {
  return run(async () => {
    const user = await assertUser();
    const data = ProjectInput.parse(input);
    const [clash, current] = await Promise.all([
      db.project.findFirst({ where: { slug: data.slug, NOT: { id } }, select: { title: true } }),
      db.project.findUniqueOrThrow({ where: { id }, select: { slug: true, status: true, publishedAt: true } }),
    ]);
    if (clash) throw new Error(`The slug "${data.slug}" is already used by "${clash.title}".`);
    const updated = await db.project.update({
      where: { id },
      data: {
        ...data,
        blocks: data.blocks as unknown as Prisma.InputJsonValue,
        publishedAt: data.status === "PUBLISHED" ? (current.publishedAt ?? new Date()) : current.publishedAt,
      },
      include: { cover: true },
    });
    await logActivity(user.id, current.status !== data.status ? (data.status === "PUBLISHED" ? "Published a project" : "Unpublished a project") : "Edited a project", updated.title);
    bust();
    if (current.slug !== updated.slug) revalidatePath(`/work/${current.slug}`);
    return toProjectDTO(updated);
  });
}

export async function setProjectFlags(id: string, flags: { featured?: boolean; status?: "DRAFT" | "PUBLISHED" }) {
  return run(async () => {
    const user = await assertUser();
    const current = await db.project.findUniqueOrThrow({ where: { id } });
    const updated = await db.project.update({
      where: { id },
      data: { ...flags, ...(flags.status === "PUBLISHED" && !current.publishedAt ? { publishedAt: new Date() } : {}) },
    });
    if (flags.status) await logActivity(user.id, flags.status === "PUBLISHED" ? "Published a project" : "Unpublished a project", updated.title);
    bust();
    return null;
  });
}

export async function reorderProjects(ids: string[]) {
  return run(async () => {
    await assertUser();
    // One statement instead of one round trip per project.
    const order = z.array(z.string().max(40)).max(500).parse(ids);
    await db.$executeRaw`UPDATE "Project" AS p SET "sortOrder" = v.ord - 1, "updatedAt" = now() FROM unnest(${order}::text[]) WITH ORDINALITY AS v(id, ord) WHERE p."id" = v.id`;
    bust();
    return null;
  });
}

export async function duplicateProject(id: string) {
  return run(async () => {
    const user = await assertUser();
    const p = await db.project.findUniqueOrThrow({ where: { id } });
    const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...rest } = p;
    const copy = await db.project.create({
      data: { ...rest, blocks: p.blocks as Prisma.InputJsonValue, title: `${p.title} (copy)`, slug: await uniqueSlug(`${p.slug}-copy`), status: "DRAFT", sortOrder: p.sortOrder + 1 },
    });
    await logActivity(user.id, "Duplicated a project", p.title);
    bust();
    return { id: copy.id };
  });
}

export async function deleteProject(id: string) {
  return run(async () => {
    const user = await assertUser();
    const p = await db.project.delete({ where: { id } });
    await logActivity(user.id, "Deleted a project", p.title);
    bust();
    revalidatePath(`/work/${p.slug}`);
    return null;
  });
}

export async function suggestSlug(title: string, id: string) {
  await assertUser();
  return uniqueSlug(slugify(title), id);
}
