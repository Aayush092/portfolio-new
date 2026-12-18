import type { MetadataRoute } from "next";
import { getPublishedSite } from "@/lib/site/store";
import { siteUrl } from "@/lib/site-url";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = siteUrl();
  const site = await getPublishedSite().catch(() => null);
  const indexable = site?.seo.indexable ?? true;
  return {
    rules: indexable ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${base}/sitemap.xml`,
  };
}
