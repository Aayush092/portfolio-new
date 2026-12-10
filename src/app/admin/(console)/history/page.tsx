import type { Metadata } from "next";
import { History, type VersionRow } from "@/components/admin/History";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { normalizeSite } from "@/lib/site/normalize";
import { changedParts, getDraftStatus } from "@/lib/site/store";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  await requireUser();
  const [rows, row, status] = await Promise.all([
    db.siteVersion.findMany({ orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } }),
    db.siteConfig.findUnique({ where: { id: "main" } }),
    getDraftStatus(),
  ]);
  const live = row ? normalizeSite(row.published) : null;
  const versions: VersionRow[] = rows.map((v, i) => ({
    id: v.id,
    createdAt: v.createdAt.toISOString(),
    by: v.user?.name ?? null,
    note: v.note,
    changed: v.changed,
    // How this version differs from what is live now: what a roll back would change.
    differs: live ? changedParts(normalizeSite(v.data), live) : [],
    live: i === 0,
  }));
  return <History versions={versions} hasDraft={status.changed.length > 0} />;
}
