import "server-only";
import { unstable_cache } from "next/cache";

/*
 * The theme's Google Fonts stylesheet is fetched on the server and written into the page, so the
 * browser doesn't wait on a separate blocking request to fonts.googleapis.com before it can
 * paint. The font files themselves still come from fonts.gstatic.com, with `display=swap`.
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

/** The fonts stylesheet text, plus the Latin files of the given families, to preload. */
export async function inlineFonts(href: string | null, preloadFamilies: string[] = []) {
  if (!href) return null;
  const css = await fetchCss(href).catch(() => null);
  if (!css) return null;
  const preload: string[] = [];
  for (const block of css.split("/* latin */").slice(1)) {
    const face = block.slice(0, block.indexOf("}"));
    const family = face.match(/font-family:\s*'([^']+)'/)?.[1];
    const url = face.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/)?.[1];
    if (family && url && preloadFamilies.includes(family) && !preload.includes(url)) preload.push(url);
  }
  return { css, preload: preload.slice(0, 2) };
}
