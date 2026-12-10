import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteContext } from "@/lib/site/context";
import "./site.css";
import "./motion.css";

export async function generateMetadata(): Promise<Metadata> {
  const { site, ogImage } = await getSiteContext();
  const seo = site.seo;
  const base = process.env.SITE_URL || "http://localhost:3100";
  return {
    metadataBase: new URL(base),
    title: { default: seo.defaultTitle || site.profile.name, template: seo.titleTemplate },
    description: seo.description,
    keywords: seo.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
    applicationName: seo.siteName,
    authors: [{ name: site.profile.name }],
    robots: seo.indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: seo.siteName,
      title: seo.defaultTitle,
      description: seo.description,
      ...(seo.shareStyle === "image" && ogImage ? { images: [{ url: ogImage.url, alt: ogImage.alt }] } : {}),
    },
    twitter: { card: "summary_large_image", creator: seo.twitter || undefined },
    alternates: { types: { "application/rss+xml": [{ url: "/notes/rss.xml", title: `${site.profile.name}: notes` }] } },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSiteContext();
  return <SiteShell ctx={ctx}>{children}</SiteShell>;
}
