import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite, getPublishedSite } from "@/lib/site/store";

/** Downloads every setting and project as one JSON file, for backups or moving hosts. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "OWNER") return new Response("Only the site owner can export data.", { status: 403 });
  const [draft, published, projects, media] = await Promise.all([
    getDraftSite(),
    getPublishedSite(),
    db.project.findMany({ orderBy: { sortOrder: "asc" } }),
    db.media.findMany({ orderBy: { createdAt: "asc" } }),
  ]);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), version: 1, site: draft, published, projects, media }, null, 2);
  const date = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="portfolio-export-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
