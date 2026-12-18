import { ImageResponse } from "next/og";
import { googleFontData } from "@/lib/og";
import { initials } from "@/lib/site/render";
import { getPublishedSite } from "@/lib/site/store";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Icon() {
  const site = await getPublishedSite();
  const t = site.theme;
  const text = initials(site.profile.name) || "P";
  const font = await googleFontData(t.fonts.display, t.type.displayWeight, text);
  const radius = Math.min(32, Math.round(t.shape.radius * 1.4));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: radius, background: t.light.text, color: t.light.bg, fontSize: 34, letterSpacing: "-0.02em", ...(font ? { fontFamily: "Display" } : {}) }}>
        {text}
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Display", data: font, weight: 700, style: "normal" }] : undefined },
  );
}
