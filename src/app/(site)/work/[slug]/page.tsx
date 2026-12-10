import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/site/case/CaseStudy";
import { JsonLd } from "@/components/site/JsonLd";
import { projectGraph } from "@/lib/seo/structured";
import { getProjectBySlug, getProjectMedia } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getSiteContext } from "@/lib/site/context";

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const rows = await db.project.findMany({ where: { status: "PUBLISHED" }, select: { slug: true } });
    return rows.map((r) => ({ slug: r.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await getProjectBySlug(slug);
  if (!found) return { title: "Not found" };
  const p = found.project;
  return {
    title: p.seoTitle || p.title,
    description: p.seoDescription || p.summary,
    alternates: { canonical: `/work/${p.slug}` },
    openGraph: { type: "article", title: p.seoTitle || p.title, description: p.seoDescription || p.summary },
  };
}

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getSiteContext();
  const found = await getProjectBySlug(slug);
  if (!found) notFound();
  const media = await getProjectMedia(found.project);
  return (
    <>
      <JsonLd data={projectGraph(ctx, found.project)} />
      <CaseStudy ctx={ctx} project={found.project} next={found.next} media={media} />
    </>
  );
}
