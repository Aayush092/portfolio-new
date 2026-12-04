import "server-only";
import type { FontChoice } from "@/lib/site/schema";

/** Fetches a static TTF/OTF instance of a Google font, limited to the characters used. */
export async function googleFontData(font: FontChoice, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const family = encodeURIComponent(font.family).replace(/%20/g, "+");
    const w = Math.max(100, Math.min(900, Math.round(weight / 100) * 100));
    const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${w}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(5000) })).text();
    const match = css.match(/src:\s*url\((.+?)\)\s*format\('(opentype|truetype)'\)/);
    if (!match) return null;
    const res = await fetch(match[1], { signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function ogFonts(display: FontChoice, displayWeight: number, body: FontChoice, text: string) {
  const [d, b] = await Promise.all([googleFontData(display, displayWeight, text), googleFontData(body, 500, text)]);
  const fonts: { name: string; data: ArrayBuffer; weight: 400 | 500 | 700 | 900; style: "normal" }[] = [];
  if (d) fonts.push({ name: "Display", data: d, weight: 700, style: "normal" });
  if (b) fonts.push({ name: "Body", data: b, weight: 500, style: "normal" });
  return fonts;
}

export function fitSize(text: string, width: number, ratio: number, max: number) {
  const len = Math.max(1, text.length);
  return Math.min(max, Math.floor(width / (len * ratio)));
}
