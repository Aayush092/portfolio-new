import { ImageResponse } from "next/og";
import { readableOn } from "@/lib/color";
import { getPublishedProjects } from "@/lib/content/queries";
import { fitSize, ogFonts } from "@/lib/og";
import { getPublishedSite } from "@/lib/site/store";

export const alt = "Case study";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

// Listing the projects lets each image be drawn once and cached, instead of on every request.
export async function generateStaticParams() {
  return (await getPublishedProjects().catch(() => [])).map((p) => ({ slug: p.slug }));
}

export default async function ProjectOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [site, projects] = await Promise.all([getPublishedSite(), getPublishedProjects()]);
  const project = projects.find((p) => p.slug === slug);
  const t = site.theme;
  const bg = project?.color ?? t.light.accent;
  const fg = readableOn(bg);
  const upper = t.type.displayCase === "uppercase";
  const title = project ? (upper ? project.title.toUpperCase() : project.title) : "Case study";
  const summary = project?.summary ?? "";
  const meta = [project?.client, project?.year ? String(project.year) : ""].filter(Boolean).join("   ");
  const fonts = await ogFonts(t.fonts.display, t.type.displayWeight, t.fonts.body, `${title}${summary}${meta}${site.profile.name}Case study`);
  const condensed = /condensed|narrow|anton|oswald|bebas|shoulders/i.test(t.fonts.display.family);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: bg, color: fg, fontFamily: "Body" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26 }}>
          <span>{site.profile.name}</span>
          <span>{meta}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Display", fontSize: fitSize(title, 1072, condensed ? 0.42 : 0.6, 240), lineHeight: 0.9, letterSpacing: `${t.type.displayTracking}em` }}>{title}</div>
          <div style={{ marginTop: 28, fontSize: 34, lineHeight: 1.25, maxWidth: 1000 }}>{summary}</div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
