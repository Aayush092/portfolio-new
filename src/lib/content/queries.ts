import "server-only";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { db } from "@/lib/db";
import type { Media, Project } from "@/generated/prisma/client";
import { TAGS } from "@/lib/site/store";
import { mediaIdsInBlocks, parseBlocks } from "./blocks";
import type { MediaDTO, ProjectDTO } from "./types";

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

const publishedProjects = unstable_cache(
  async () => {
    const rows = await db.project.findMany({ where: { status: "PUBLISHED" }, include: { cover: true }, orderBy: ORDER });
    return rows.map(toProjectDTO);
  },
  ["projects-published"],
  { tags: [TAGS.projects, TAGS.media], revalidate: 3600 },
);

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
  ["media-by-ids"],
  { tags: [TAGS.media], revalidate: 3600 },
);

export async function getMediaMap(ids: (string | null | undefined)[]) {
  const clean = [...new Set(ids.filter((v): v is string => !!v))].sort();
  return mediaByIds(clean);
}

export async function getProjectMedia(project: ProjectDTO) {
  return getMediaMap(mediaIdsInBlocks(project.blocks));
}
