import type { Metadata } from "next";
import { ServicesEditor } from "@/components/admin/ContentEditors";
import { requireUser } from "@/lib/auth/session";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage() {
  await requireUser();
  const site = await getDraftSite();
  return <ServicesEditor initial={site.services} />;
}
