import type { Metadata } from "next";
import { LayoutBuilder } from "@/components/admin/LayoutBuilder";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Layout" };

export default async function LayoutPage() {
  await requireUser();
  const [site, first] = await Promise.all([getDraftSite(), db.project.findFirst({ orderBy: { sortOrder: "asc" }, select: { slug: true, title: true } })]);
  const pages = [{ label: "Home", path: "/" }, { label: "All work", path: "/work" }, ...(first ? [{ label: `Case study: ${first.title}`, path: `/work/${first.slug}` }] : [])];
  return (
    <LayoutBuilder
      initial={{ sections: site.sections, nav: site.nav, footer: site.footer, caseStudy: site.caseStudy, workPage: site.workPage }}
      pages={pages}
      theme={site.theme}
    />
  );
}
