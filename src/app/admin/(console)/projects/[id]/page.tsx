import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectEditor } from "@/components/admin/ProjectEditor";
import { requireUser } from "@/lib/auth/session";
import { mediaIdsInBlocks } from "@/lib/content/blocks";
import { toMediaDTO, toProjectDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await db.project.findUnique({ where: { id }, select: { title: true } });
  return { title: p ? `Edit ${p.title}` : "Project" };
}

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const row = await db.project.findUnique({ where: { id }, include: { cover: true } });
  if (!row) notFound();
  const project = toProjectDTO(row);
  const ids = mediaIdsInBlocks(project.blocks);
  const [media, all] = await Promise.all([ids.length ? db.media.findMany({ where: { id: { in: ids } } }) : [], db.project.findMany({ select: { stack: true } })]);
  const suggestions = [...new Set(all.flatMap((p) => p.stack))].sort();
  return (
    <ProjectEditor
      project={project}
      media={Object.fromEntries(media.map((m) => [m.id, toMediaDTO(m)]))}
      siteUrl={siteUrl()}
      suggestions={suggestions}
    />
  );
}
