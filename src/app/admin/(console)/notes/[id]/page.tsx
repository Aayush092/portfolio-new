import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostEditor } from "@/components/admin/PostEditor";
import { requireUser } from "@/lib/auth/session";
import { mediaIdsInBlocks } from "@/lib/content/blocks";
import { toMediaDTO, toPostDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await db.post.findUnique({ where: { id }, select: { title: true } });
  return { title: p ? `Edit ${p.title}` : "Note" };
}

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const row = await db.post.findUnique({ where: { id }, include: { cover: true } });
  if (!row) notFound();
  const post = toPostDTO(row);
  const ids = mediaIdsInBlocks(post.blocks);
  const [media, all] = await Promise.all([ids.length ? db.media.findMany({ where: { id: { in: ids } } }) : [], db.post.findMany({ select: { tags: true } })]);
  return (
    <PostEditor
      post={post}
      media={Object.fromEntries(media.map((m) => [m.id, toMediaDTO(m)]))}
      siteUrl={siteUrl()}
      tagSuggestions={[...new Set(all.flatMap((p) => p.tags))].sort()}
    />
  );
}
