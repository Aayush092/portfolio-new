import type { Metadata } from "next";
import { listSavedThemes } from "@/app/admin/actions/site";
import { ThemeStudio } from "@/components/admin/ThemeStudio";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Theme" };

export default async function ThemePage() {
  await requireUser();
  const [site, saved, first] = await Promise.all([getDraftSite(), listSavedThemes(), db.project.findFirst({ orderBy: { sortOrder: "asc" }, select: { slug: true, title: true } })]);
  const pages = [{ label: "Home", path: "/" }, { label: "All work", path: "/work" }, ...(first ? [{ label: `Case study: ${first.title}`, path: `/work/${first.slug}` }] : [])];
  return <ThemeStudio initial={site.theme} saved={saved} pages={pages} />;
}
