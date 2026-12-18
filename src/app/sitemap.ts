import type { MetadataRoute } from "next";
import { getPublishedPosts, getPublishedProjects } from "@/lib/content/queries";
import { siteUrl } from "@/lib/site-url";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  // The same cached lists the pages use, so publishing refreshes the sitemap along with them.
  const [posts, projects] = await Promise.all([getPublishedPosts().catch(() => []), getPublishedProjects().catch(() => [])]);
  return [
    { url: `${base}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/work`, changeFrequency: "monthly", priority: 0.8 },
    ...projects.map((p) => ({ url: `${base}/work/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "yearly" as const, priority: 0.7 })),
    ...(posts.length ? [{ url: `${base}/notes`, changeFrequency: "weekly" as const, priority: 0.6 }] : []),
    ...posts.map((p) => ({ url: `${base}/notes/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "yearly" as const, priority: 0.5 })),
  ];
}
