import type { Metadata } from "next";
import { Settings } from "@/components/admin/Settings";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireUser();
  const [sessions, users, site] = await Promise.all([
    db.session.findMany({ where: { userId: me.id, verified: true, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" } }),
    me.role === "OWNER" ? db.user.findMany({ orderBy: { createdAt: "asc" } }) : Promise.resolve([]),
    getDraftSite(),
  ]);
  return (
    <Settings
      me={{ name: me.name, email: me.email, role: me.role, twoFactor: me.twoFactor }}
      sessions={sessions.map((s) => ({ id: s.id, userAgent: s.userAgent, ip: s.ip, lastSeenAt: s.lastSeenAt.toISOString(), current: s.id === me.sessionId }))}
      users={users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, lastLoginAt: u.lastLoginAt?.toISOString() ?? null, twoFactor: !!u.totpSecret }))}
      features={site.features}
    />
  );
}
