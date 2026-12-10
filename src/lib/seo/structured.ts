import type { PostDTO, ProjectDTO } from "@/lib/content/types";
import type { SiteContext } from "@/lib/site/context";

/*
 * schema.org structured data, so search engines understand who the site is about and what each
 * page is: a profile page for the home page, creative works for case studies, blog posts for
 * notes, and breadcrumbs. Everything is built from content already in the admin.
 */

type Thing = Record<string, unknown>;

export function siteUrl() {
  return (process.env.SITE_URL || "http://localhost:3100").replace(/\/$/, "");
}

const abs = (base: string, u: string) => (/^https?:\/\//.test(u) ? u : `${base}${u.startsWith("/") ? "" : "/"}${u}`);

export function personId(base = siteUrl()) {
  return `${base}/#person`;
}

export function person(ctx: SiteContext, base = siteUrl()): Thing {
  const { site, portrait, projects } = ctx;
  const p = site.profile;
  const current = site.experience.find((e) => e.current && e.org);
  const marquee = site.sections.find((s) => s.type === "marquee");
  const skills = String(marquee?.options.items ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const knowsAbout = skills.length ? skills : [...new Set(projects.flatMap((x) => x.stack))].slice(0, 12);
  return {
    "@type": "Person",
    "@id": personId(base),
    name: p.name,
    url: `${base}/`,
    ...(p.role ? { jobTitle: p.role } : {}),
    ...(p.headline ? { description: p.headline } : {}),
    ...(p.email ? { email: `mailto:${p.email}` } : {}),
    ...(portrait && portrait.mimeType.startsWith("image/") ? { image: abs(base, portrait.url) } : {}),
    ...(current ? { worksFor: { "@type": "Organization", name: current.org } } : {}),
    ...(p.location ? { homeLocation: { "@type": "Place", name: p.location } } : {}),
    ...(p.socials.length ? { sameAs: p.socials.map((s) => s.url) } : {}),
    ...(knowsAbout.length ? { knowsAbout } : {}),
  };
}

function website(ctx: SiteContext, base: string): Thing {
  return {
    "@type": "WebSite",
    "@id": `${base}/#website`,
    url: `${base}/`,
    name: ctx.site.seo.siteName || ctx.site.profile.name,
    ...(ctx.site.seo.description ? { description: ctx.site.seo.description } : {}),
    inLanguage: "en",
    publisher: { "@id": personId(base) },
  };
}

function breadcrumbs(base: string, trail: { name: string; path: string }[]): Thing {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: `${base}${t.path}` })),
  };
}

export function homeGraph(ctx: SiteContext) {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      website(ctx, base),
      person(ctx, base),
      { "@type": "ProfilePage", "@id": `${base}/#profile`, url: `${base}/`, name: ctx.site.seo.defaultTitle || ctx.site.profile.name, isPartOf: { "@id": `${base}/#website` }, mainEntity: { "@id": personId(base) } },
    ],
  };
}

export function projectGraph(ctx: SiteContext, p: ProjectDTO) {
  const base = siteUrl();
  const url = `${base}/work/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      person(ctx, base),
      {
        "@type": "CreativeWork",
        "@id": `${url}#work`,
        url,
        name: p.title,
        headline: p.seoTitle || p.title,
        description: p.seoDescription || p.summary,
        author: { "@id": personId(base) },
        ...(p.year ? { dateCreated: String(p.year) } : {}),
        ...(p.publishedAt ? { datePublished: p.publishedAt } : {}),
        dateModified: p.updatedAt,
        ...(p.cover && p.cover.mimeType.startsWith("image/") ? { image: abs(base, p.cover.url) } : {}),
        ...(p.stack.length ? { keywords: p.stack.join(", ") } : {}),
        ...(p.liveUrl ? { sameAs: p.liveUrl } : {}),
        isPartOf: { "@id": `${base}/#website` },
      },
      breadcrumbs(base, [
        { name: "Home", path: "/" },
        { name: "Work", path: "/work" },
        { name: p.title, path: `/work/${p.slug}` },
      ]),
    ],
  };
}

export function workIndexGraph(ctx: SiteContext) {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        url: `${base}/work`,
        name: ctx.site.workPage.title,
        isPartOf: { "@id": `${base}/#website` },
        mainEntity: { "@type": "ItemList", itemListElement: ctx.projects.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${base}/work/${p.slug}`, name: p.title })) },
      },
      breadcrumbs(base, [
        { name: "Home", path: "/" },
        { name: "Work", path: "/work" },
      ]),
    ],
  };
}

function blogPosting(base: string, p: PostDTO): Thing {
  const url = `${base}/notes/${p.slug}`;
  return {
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    url,
    mainEntityOfPage: url,
    headline: (p.seoTitle || p.title).slice(0, 110),
    ...(p.seoDescription || p.excerpt ? { description: p.seoDescription || p.excerpt } : {}),
    author: { "@id": personId(base) },
    publisher: { "@id": personId(base) },
    ...(p.publishedAt ? { datePublished: p.publishedAt } : {}),
    dateModified: p.updatedAt,
    ...(p.cover && p.cover.mimeType.startsWith("image/") ? { image: abs(base, p.cover.url) } : {}),
    ...(p.tags.length ? { keywords: p.tags.join(", ") } : {}),
    timeRequired: `PT${p.minutes}M`,
    isPartOf: { "@id": `${base}/notes#blog` },
  };
}

export function noteGraph(ctx: SiteContext, p: PostDTO) {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      person(ctx, base),
      blogPosting(base, p),
      breadcrumbs(base, [
        { name: "Home", path: "/" },
        { name: "Writing", path: "/notes" },
        { name: p.title, path: `/notes/${p.slug}` },
      ]),
    ],
  };
}

export function notesIndexGraph(ctx: SiteContext, title: string, intro: string) {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      person(ctx, base),
      { "@type": "Blog", "@id": `${base}/notes#blog`, url: `${base}/notes`, name: title, description: intro, author: { "@id": personId(base) }, blogPost: ctx.posts.slice(0, 20).map((p) => blogPosting(base, p)) },
      breadcrumbs(base, [
        { name: "Home", path: "/" },
        { name: "Writing", path: "/notes" },
      ]),
    ],
  };
}
