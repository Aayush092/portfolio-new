import "server-only";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { db } from "@/lib/db";
import type { Media, Post, Project } from "@/generated/prisma/client";
import { TAGS } from "@/lib/site/store";
import { mediaIdsInBlocks, parseBlocks } from "./blocks";
import type { MediaDTO, PostDTO, ProjectDTO } from "./types";

export function toMediaDTO(m: Media): MediaDTO {
  return {
    id: m.id,
    url: m.url,
    filename: m.filename,
    mimeType: m.mimeType,
    size: m.size,
    width: m.width,
    height: m.height,
    alt: m.alt,
    caption: m.caption,
    focalX: m.focalX,
    focalY: m.focalY,
    blurData: m.blurData,
    originalSize: m.originalSize,
    createdAt: m.createdAt.toISOString(),
  };
}

export function toProjectDTO(p: Project & { cover: Media | null }): ProjectDTO {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    intro: p.intro,
    client: p.client,
    year: p.year,
    role: p.role,
    team: p.team,
    timeline: p.timeline,
    stack: p.stack,
    tags: p.tags,
    color: p.color,
    cover: p.cover ? toMediaDTO(p.cover) : null,
    blocks: parseBlocks(p.blocks),
    status: p.status,
    featured: p.featured,
    sortOrder: p.sortOrder,
    liveUrl: p.liveUrl,
    repoUrl: p.repoUrl,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

const ORDER = [{ sortOrder: "asc" as const }, { year: "desc" as const }, { createdAt: "desc" as const }];

// Part of every cache key below. Bump it when a DTO gains or loses fields, so a deploy never serves
// objects cached by the previous build (the data cache outlives deployments).
const DTO_VERSION = "2026-12-10";

const publishedProjects = unstable_cache(
  async () => {
    const rows = await db.project.findMany({ where: { status: "PUBLISHED" }, include: { cover: true }, orderBy: ORDER });
    return rows.map(toProjectDTO);
  },
  ["projects-published", DTO_VERSION],
  { tags: [TAGS.projects, TAGS.media], revalidate: 3600 },
);

/** Published projects only, whatever the request: for share images. */
export const getPublishedProjects = () => publishedProjects();

/** Published projects, or every project while an editor is previewing. */
export async function getProjects(): Promise<ProjectDTO[]> {
  const dm = await draftMode();
  if (!dm.isEnabled) return publishedProjects();
  const rows = await db.project.findMany({ include: { cover: true }, orderBy: ORDER });
  return rows.map(toProjectDTO);
}

export async function getProjectBySlug(slug: string) {
  const all = await getProjects();
  const index = all.findIndex((p) => p.slug === slug);
  if (index === -1) return null;
  return { project: all[index], next: all.length > 1 ? all[(index + 1) % all.length] : null };
}

const mediaByIds = unstable_cache(
  async (ids: string[]) => {
    if (!ids.length) return {} as Record<string, MediaDTO>;
    const rows = await db.media.findMany({ where: { id: { in: ids } } });
    return Object.fromEntries(rows.map((m) => [m.id, toMediaDTO(m)])) as Record<string, MediaDTO>;
  },
  ["media-by-ids", DTO_VERSION],
  { tags: [TAGS.media], revalidate: 3600 },
);

export async function getMediaMap(ids: (string | null | undefined)[]) {
  const clean = [...new Set(ids.filter((v): v is string => !!v))].sort();
  return mediaByIds(clean);
}

export async function getProjectMedia(project: ProjectDTO) {
  return getMediaMap(mediaIdsInBlocks(project.blocks));
}

/** Words a reader actually reads, from paragraph, heading, quote, callout and code blocks. */
export function readingMinutes(blocks: ReturnType<typeof parseBlocks>) {
  let words = 0;
  for (const b of blocks) {
    const text = "text" in b ? b.text : b.type === "code" ? b.code : "";
    words += text.split(/\s+/).filter(Boolean).length;
  }
  return Math.max(1, Math.round(words / 220));
}

export function toPostDTO(p: Post & { cover: Media | null }): PostDTO {
  const blocks = parseBlocks(p.blocks);
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    blocks,
    tags: p.tags,
    cover: p.cover ? toMediaDTO(p.cover) : null,
    status: p.status,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
    createdAt: p.createdAt.toISOString(),
    minutes: readingMinutes(blocks),
  };
}

const POST_ORDER = [{ publishedAt: { sort: "desc" as const, nulls: "first" as const } }, { createdAt: "desc" as const }];

const publishedPosts = unstable_cache(
  async () => {
    const rows = await db.post.findMany({ where: { status: "PUBLISHED", publishedAt: { lte: new Date() } }, include: { cover: true }, orderBy: POST_ORDER });
    return rows.map(toPostDTO);
  },
  ["posts-published", DTO_VERSION],
  { tags: [TAGS.posts, TAGS.media], revalidate: 3600 },
);

/** Published notes only, whatever the request: for the feed and the sitemap. */
export const getPublishedPosts = () => publishedPosts();

/** Published notes, newest first, or every note while an editor is previewing. */
export async function getPosts(): Promise<PostDTO[]> {
  const dm = await draftMode();
  if (!dm.isEnabled) return publishedPosts();
  const rows = await db.post.findMany({ include: { cover: true }, orderBy: POST_ORDER });
  return rows.map(toPostDTO);
}

export async function getPostBySlug(slug: string) {
  const all = await getPosts();
  const index = all.findIndex((p) => p.slug === slug);
  if (index === -1) return null;
  // Newer and older neighbours, for the links at the end of a note.
  return { post: all[index], newer: all[index - 1] ?? null, older: all[index + 1] ?? null };
}
