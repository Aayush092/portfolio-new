import { Shell } from "@/components/admin/Shell";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite, getDraftStatus } from "@/lib/site/store";
import { storageDriver } from "@/lib/storage";
import { siteUrl } from "@/lib/site-url";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [status, unread, site, projects] = await Promise.all([
    getDraftStatus(),
    db.message.count({ where: { status: "NEW" } }),
    getDraftSite(),
    db.project.findMany({ select: { id: true, title: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <Shell
      user={{ name: user.name, email: user.email, role: user.role }}
      changed={status.changed}
      unread={unread}
      site={{ name: site.profile.name, accent: site.theme.light.accent, accentText: site.theme.light.accentText, url: siteUrl() }}
      projects={projects}
      storage={storageDriver()}
    >
      {children}
    </Shell>
  );
}
