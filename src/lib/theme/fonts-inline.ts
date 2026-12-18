import "server-only";
import { unstable_cache } from "next/cache";

/*
 * The theme's Google Fonts stylesheet is fetched on the server and written into the page, so the
 * browser doesn't wait on a separate blocking request to fonts.googleapis.com before it can
 * paint. The font files come from this site too (app/fonts), with `display=swap`, except the
 * display font: headlines wait for it, because their size is worked out for that font and a
 * stand-in would be far too wide. It is preloaded, and browsers give up waiting after 3 seconds.
 * The stylesheet is cached for a day per font selection; if fetching fails, the page falls back
 * to the ordinary <link>.
 */

// Google serves WOFF2 with unicode-range subsets to modern browsers; ask as one.
const MODERN_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const fetchCss = unstable_cache(
  async (href: string) => {
    if (!href.startsWith("https://fonts.googleapis.com/")) return null;
    const res = await fetch(href, { headers: { "User-Agent": MODERN_UA }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const css = await res.text();
    // Only accept what a font stylesheet should contain.
    if (!css.includes("@font-face") || /<\/?\s*style/i.test(css) || /url\((?!https:\/\/fonts\.gstatic\.com\/)/.test(css)) return null;
    return css;
  },
  ["google-fonts-css-v1"],
  { revalidate: 86400 },
);

/** The fonts stylesheet text, plus the Latin files to preload for the given families and weights. `waitFor` is the display font. */
export async function inlineFonts(href: string | null, preloads: { family: string; weight: number }[] = [], waitFor?: string) {
  if (!href) return null;
  const sheet = await fetchCss(href).catch(() => null);
  if (!sheet) return null;
  const css = waitFor ? sheet.replace(/@font-face\s*{[^}]*}/g, (face) => (face.includes(`'${waitFor}'`) ? face.replace("font-display: swap", "font-display: block") : face)) : sheet;
  // Of each family's faces, the one nearest the wanted weight: some fonts stop short of the theme's.
  const best = new Map<string, { url: string; off: number }>();
  for (const block of css.split("/* latin */").slice(1)) {
    const face = block.slice(0, block.indexOf("}"));
    const family = face.match(/font-family:\s*'([^']+)'/)?.[1];
    const url = face.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/)?.[1];
    const [from, to = from] = (face.match(/font-weight:\s*([\d ]+)/)?.[1] ?? "400").trim().split(/\s+/).map(Number);
    const want = preloads.find((p) => p.family === family);
    if (!family || !url || !want) continue;
    const off = Math.max(from - want.weight, want.weight - to, 0);
    if (off < (best.get(family)?.off ?? Infinity)) best.set(family, { url, off });
  }
  // Addresses app/fonts can serve; anything else stays with Google.
  const local = (s: string) => s.replace(/https:\/\/fonts\.gstatic\.com\/(?=s\/[a-z0-9]+\/v\d+\/[\w-]+\.woff2)/gi, "/fonts/");
  return { css: local(css), preload: [...new Set([...best.values()].map((b) => local(b.url)))] };
}
