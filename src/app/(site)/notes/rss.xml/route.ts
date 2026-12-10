import { blocksToHtml, xmlEscape } from "@/lib/content/feed";
import { mediaIdsInBlocks } from "@/lib/content/blocks";
import { getMediaMap, getPublishedPosts } from "@/lib/content/queries";
import { getPublishedSite } from "@/lib/site/store";

export const revalidate = 3600;

/** RSS 2.0 feed of published notes, with the full text for feed readers. */
export async function GET(req: Request) {
  const base = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const [site, posts] = await Promise.all([getPublishedSite(), getPublishedPosts()]);
  const recent = posts.slice(0, 30);
  const media = await getMediaMap(recent.flatMap((p) => [...mediaIdsInBlocks(p.blocks), p.cover?.id]));
  const section = site.sections.find((s) => s.type === "notes");
  const title = `${section?.title || "Writing"} · ${site.profile.name}`;
  const description = section?.intro || site.seo.description;
  const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

  const items = recent
    .map((p) => {
      const url = `${base}/notes/${p.slug}`;
      const cover = p.cover && p.cover.mimeType.startsWith("image/") ? `<img src="${xmlEscape(p.cover.url.startsWith("http") ? p.cover.url : base + p.cover.url)}" alt="${xmlEscape(p.cover.alt)}"/>` : "";
      return `    <item>
      <title>${xmlEscape(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      ${p.publishedAt ? `<pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>` : ""}
      ${p.excerpt ? `<description>${xmlEscape(p.excerpt)}</description>` : ""}
      ${p.tags.map((t) => `<category>${xmlEscape(t)}</category>`).join("")}
      <content:encoded>${cdata(cover + blocksToHtml(p.blocks, media, base))}</content:encoded>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${xmlEscape(title)}</title>
    <link>${base}/notes</link>
    <description>${xmlEscape(description)}</description>
    <language>en</language>
    <atom:link href="${base}/notes/rss.xml" rel="self" type="application/rss+xml"/>
    ${recent[0]?.publishedAt ? `<lastBuildDate>${new Date(recent[0].publishedAt).toUTCString()}</lastBuildDate>` : ""}
${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
