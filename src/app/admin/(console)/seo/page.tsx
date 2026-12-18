import type { Metadata } from "next";
import { SeoEditor, type SeoCheck } from "@/components/admin/SeoEditor";
import { requireUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";
import { siteUrl } from "@/lib/site-url";

export const metadata: Metadata = { title: "SEO" };

export default async function SeoPage() {
  await requireUser();
  const site = await getDraftSite();
  const [og, projects, noAlt] = await Promise.all([
    site.seo.ogImageId ? db.media.findUnique({ where: { id: site.seo.ogImageId } }) : null,
    db.project.findMany({ where: { status: "PUBLISHED" }, select: { title: true, summary: true, seoDescription: true, coverId: true } }),
    db.media.count({ where: { alt: "", mimeType: { startsWith: "image/" } } }),
  ]);
  const base = siteUrl();
  const missingDesc = projects.filter((p) => !p.seoDescription && !p.summary);
  const missingCover = projects.filter((p) => !p.coverId);
  const checks: SeoCheck[] = [
    { ok: !!site.seo.description && site.seo.description.length >= 50 && site.seo.description.length <= 160, label: "Site description", detail: "Between 50 and 160 characters reads well in search results." },
    { ok: site.seo.indexable, label: "Search engines allowed", detail: site.seo.indexable ? "Your site can appear in search results." : "Search engines are asked not to list your site." },
    { ok: !/localhost|example\.com/.test(base), label: "Public address set", detail: "Set SITE_URL to your real domain so links in search and shares are right." },
    { ok: missingDesc.length === 0, label: "Every project has a description", detail: missingDesc.length ? `Missing on ${missingDesc.map((p) => p.title).join(", ")}.` : "All published projects describe themselves.", href: "/admin/projects" },
    { ok: missingCover.length === 0, label: "Every project has a cover", detail: missingCover.length ? `Missing on ${missingCover.map((p) => p.title).join(", ")}.` : "Covers are used in share images and lists.", href: "/admin/projects" },
    { ok: site.profile.socials.length > 0, label: "Profiles linked", detail: site.profile.socials.length ? "Search engines connect your site to your other profiles." : "Add links such as GitHub or LinkedIn so search engines can connect your profiles.", href: "/admin/profile" },
    { ok: noAlt === 0, label: "Images have alt text", detail: noAlt ? `${noAlt} ${noAlt === 1 ? "image is" : "images are"} missing a description.` : "All images are described.", href: "/admin/media" },
  ];
  return <SeoEditor initial={site.seo} ogImage={og ? toMediaDTO(og) : null} siteUrl={base} name={site.profile.name} headline={site.profile.headline} theme={site.theme} checks={checks} />;
}
