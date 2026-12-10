import type { Metadata } from "next";
import { Inbox } from "@/components/admin/Inbox";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite } from "@/lib/site/store";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireUser();
  const { m } = await searchParams;
  const [rows, site] = await Promise.all([db.message.findMany({ orderBy: { createdAt: "desc" }, take: 300 }), getDraftSite()]);
  return (
    <Inbox
      initial={rows.map((r) => ({ id: r.id, name: r.name, email: r.email, body: r.body, timing: r.timing, budget: r.budget, status: r.status, starred: r.starred, spamReason: r.spamReason, createdAt: r.createdAt.toISOString() }))}
      contact={site.contact}
      openId={m ?? null}
    />
  );
}
