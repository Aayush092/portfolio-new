import { ImageResponse } from "next/og";
import { fitSize, ogFonts } from "@/lib/og";
import { getPublishedSite } from "@/lib/site/store";

export const alt = "Portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

export default async function OgImage() {
  const site = await getPublishedSite();
  const t = site.theme;
  const pal = t.mode === "dark" ? t.dark : t.light;
  const upper = t.type.displayCase === "uppercase";
  const name = upper ? site.profile.name.toUpperCase() : site.profile.name;
  const line = site.profile.headline || site.profile.role;
  const foot = [site.profile.role, site.profile.location].filter(Boolean);
  const fonts = await ogFonts(t.fonts.display, t.type.displayWeight, t.fonts.body, `${name}${line}${foot.join("")}${site.profile.availability.label}`);
  const condensed = t.fonts.display.category === "display" && /condensed|narrow|anton|oswald|bebas|shoulders/i.test(t.fonts.display.family);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: pal.accent, color: pal.accentText, fontFamily: "Body" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 500 }}>
          <span>{foot.join("   ")}</span>
          {site.profile.availability.label ? <span>{site.profile.availability.label}</span> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Display", fontSize: fitSize(name, 1072, condensed ? 0.42 : 0.6, 260), lineHeight: 0.9, letterSpacing: `${t.type.displayTracking}em` }}>{name}</div>
          <div style={{ marginTop: 28, fontSize: 36, lineHeight: 1.25, maxWidth: 980 }}>{line}</div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
