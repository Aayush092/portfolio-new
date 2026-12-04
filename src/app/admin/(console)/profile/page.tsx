import type { Metadata } from "next";
import { ProfileEditor } from "@/components/admin/ContentEditors";
import { requireUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  await requireUser();
  const site = await getDraftSite();
  const ids = [site.profile.portraitId, site.profile.cvId].filter((v): v is string => !!v);
  const media = ids.length ? await db.media.findMany({ where: { id: { in: ids } } }) : [];
  return <ProfileEditor initial={site.profile} media={Object.fromEntries(media.map((m) => [m.id, toMediaDTO(m)]))} />;
}
