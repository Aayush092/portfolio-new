import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/site/JsonLd";
import { NoteArticle } from "@/components/site/notes/NoteArticle";
import { noteGraph } from "@/lib/seo/structured";
import { mediaIdsInBlocks } from "@/lib/content/blocks";
import { getMediaMap, getPostBySlug } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getSiteContext } from "@/lib/site/context";

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const rows = await db.post.findMany({ where: { status: "PUBLISHED", publishedAt: { lte: new Date() } }, select: { slug: true } });
    return rows.map((r) => ({ slug: r.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await getPostBySlug(slug);
  if (!found) return { title: "Not found" };
  const p = found.post;
  const description = p.seoDescription || p.excerpt || undefined;
  return {
    title: p.seoTitle || p.title,
    description,
    alternates: { canonical: `/notes/${p.slug}` },
    openGraph: {
      type: "article",
      title: p.seoTitle || p.title,
      description,
      publishedTime: p.publishedAt ?? undefined,
      modifiedTime: p.updatedAt,
      tags: p.tags,
      ...(p.cover && p.cover.mimeType.startsWith("image/") ? { images: [{ url: p.cover.url, alt: p.cover.alt }] } : {}),
    },
  };
}

export default async function NotePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getSiteContext();
  const found = await getPostBySlug(slug);
  if (!found) notFound();
  const media = await getMediaMap(mediaIdsInBlocks(found.post.blocks));
  return (
    <>
      <JsonLd data={noteGraph(ctx, found.post)} />
      <NoteArticle ctx={ctx} post={found.post} newer={found.newer} older={found.older} media={media} />
    </>
  );
}
