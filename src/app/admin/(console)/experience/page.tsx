import type { Metadata } from "next";
import { ExperienceEditor } from "@/components/admin/ContentEditors";
import { requireUser } from "@/lib/auth/session";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Experience" };

export default async function ExperiencePage() {
  await requireUser();
  const site = await getDraftSite();
  return <ExperienceEditor initial={site.experience} />;
}
