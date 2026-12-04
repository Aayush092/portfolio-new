import type { MetadataRoute } from "next";
import { getPublishedSite } from "@/lib/site/store";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.SITE_URL || "http://localhost:3100").replace(/\/$/, "");
  const site = await getPublishedSite().catch(() => null);
  const indexable = site?.seo.indexable ?? true;
  return {
    rules: indexable ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${base}/sitemap.xml`,
  };
}
