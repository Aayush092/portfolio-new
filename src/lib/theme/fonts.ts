import type { FontChoice } from "@/lib/site/schema";

export type FontEntry = FontChoice & { note?: string };

/**
 * A curated set of Google Fonts that hold up in a portfolio. Any other Google
 * font can still be added by name in the theme editor.
 * `spec` is the axis string Google Fonts expects after the family name.
 */
export const FONT_CATALOG: FontEntry[] = [
  // Grotesques and neo-grotesques
  { family: "Archivo", spec: "wdth,wght@62..125,100..900", category: "sans", wdth: true, note: "Width axis from condensed to extended" },
  { family: "Sofia Sans", spec: "wght@1..1000", category: "sans", wdth: false },
  { family: "Funnel Sans", spec: "wght@300..800", category: "sans", wdth: false },
  { family: "Hanken Grotesk", spec: "wght@100..900", category: "sans", wdth: false },
  { family: "Schibsted Grotesk", spec: "wght@400..900", category: "sans", wdth: false },
  { family: "Instrument Sans", spec: "wdth,wght@75..100,400..700", category: "sans", wdth: true },
  { family: "Mona Sans", spec: "wdth,wght@75..125,200..900", category: "sans", wdth: true, note: "Width axis" },
  { family: "Host Grotesk", spec: "wght@300..800", category: "sans", wdth: false },
  { family: "Familjen Grotesk", spec: "wght@400..700", category: "sans", wdth: false },
  { family: "Onest", spec: "wght@100..900", category: "sans", wdth: false },
  { family: "Figtree", spec: "wght@300..900", category: "sans", wdth: false },
  { family: "Geist", spec: "wght@100..900", category: "sans", wdth: false },
  { family: "Inter", spec: "wght@100..900", category: "sans", wdth: false },
  { family: "DM Sans", spec: "wght@100..1000", category: "sans", wdth: false },
  { family: "Public Sans", spec: "wght@100..900", category: "sans", wdth: false },
  { family: "Space Grotesk", spec: "wght@300..700", category: "sans", wdth: false },
  { family: "Bricolage Grotesque", spec: "wdth,wght@75..100,200..800", category: "sans", wdth: true },
  // Display
  { family: "Sofia Sans Extra Condensed", spec: "wght@1..1000", category: "display", wdth: false, note: "Very condensed, poster headlines" },
  { family: "Sofia Sans Condensed", spec: "wght@1..1000", category: "display", wdth: false },
  { family: "Big Shoulders Display", spec: "wght@100..900", category: "display", wdth: false },
  { family: "Funnel Display", spec: "wght@300..800", category: "display", wdth: false },
  { family: "Unbounded", spec: "wght@200..900", category: "display", wdth: false, note: "Wide and round" },
  { family: "Syne", spec: "wght@400..800", category: "display", wdth: false },
  { family: "Anton", spec: "", category: "display", wdth: false },
  { family: "Oswald", spec: "wght@200..700", category: "display", wdth: false },
  { family: "Archivo Narrow", spec: "wght@400..700", category: "display", wdth: false },
  // Serif
  { family: "Fraunces", spec: "wght@100..900", category: "serif", wdth: false },
  { family: "Newsreader", spec: "wght@200..800", category: "serif", wdth: false },
  { family: "Instrument Serif", spec: "", category: "serif", wdth: false },
  { family: "Bodoni Moda", spec: "wght@400..900", category: "serif", wdth: false },
  { family: "Young Serif", spec: "", category: "serif", wdth: false },
  { family: "Source Serif 4", spec: "wght@200..900", category: "serif", wdth: false },
  { family: "Literata", spec: "wght@200..900", category: "serif", wdth: false },
  { family: "EB Garamond", spec: "wght@400..800", category: "serif", wdth: false },
  // Mono
  { family: "Geist Mono", spec: "wght@100..900", category: "mono", wdth: false },
  { family: "JetBrains Mono", spec: "wght@100..800", category: "mono", wdth: false },
  { family: "IBM Plex Mono", spec: "wght@300;400;500;600", category: "mono", wdth: false },
  { family: "Martian Mono", spec: "wdth,wght@75..112.5,100..800", category: "mono", wdth: true },
  { family: "DM Mono", spec: "wght@300;400;500", category: "mono", wdth: false },
  { family: "Fragment Mono", spec: "", category: "mono", wdth: false },
  { family: "Space Mono", spec: "wght@400;700", category: "mono", wdth: false },
  { family: "Red Hat Mono", spec: "wght@300..700", category: "mono", wdth: false },
];

export function findFont(family: string) {
  return FONT_CATALOG.find((f) => f.family.toLowerCase() === family.toLowerCase());
}

const FALLBACKS: Record<FontChoice["category"], string> = {
  sans: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  display: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  serif: "ui-serif, Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
};

export function fontStack(font: FontChoice) {
  const safe = font.family.replace(/["\\]/g, "");
  return `"${safe}", ${FALLBACKS[font.category]}`;
}

/** Builds one Google Fonts css2 URL for every distinct family in the list. */
export function googleFontsHref(fonts: FontChoice[]) {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const f of fonts) {
    const key = f.family.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const family = encodeURIComponent(f.family).replace(/%20/g, "+");
    const spec = f.spec.trim().replace(/[^a-zA-Z0-9@,.;]/g, "");
    parts.push(`family=${family}${spec ? `:${spec}` : ""}`);
  }
  if (!parts.length) return null;
  return `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
}
