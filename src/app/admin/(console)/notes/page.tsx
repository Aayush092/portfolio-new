import type { Metadata } from "next";
import { NotesList } from "@/components/admin/NotesList";
import { requireUser } from "@/lib/auth/session";
import { toPostDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Writing" };

export default async function NotesPage() {
  await requireUser();
  const rows = await db.post.findMany({ include: { cover: true }, orderBy: [{ updatedAt: "desc" }] });
  return <NotesList initial={rows.map(toPostDTO)} />;
}
