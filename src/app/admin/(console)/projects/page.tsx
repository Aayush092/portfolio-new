import type { Metadata } from "next";
import { ProjectsList } from "@/components/admin/ProjectsList";
import { requireUser } from "@/lib/auth/session";
import { toProjectDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  await requireUser();
  const rows = await db.project.findMany({ include: { cover: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return <ProjectsList initial={rows.map(toProjectDTO)} />;
}
