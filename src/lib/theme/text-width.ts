import "server-only";
import { unstable_cache } from "next/cache";
import type { FontChoice, ThemeTokens } from "@/lib/site/schema";

/*
 * How wide a line of text is in the theme's display font, worked out on the server from the font
 * file itself. It lets CSS set a line to exactly fill its container on the very first paint, with
 * no measuring in the browser and so no jump once scripts and fonts arrive.
 */

/** Printable ASCII, fetched as one set so most lines share a single cached font request. */
const COMMON = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");

/** The weight or width a browser would use: the theme's value, kept inside what the font offers. */
function axis(spec: string, name: string, want: number): number | null {
  const [tags, tuples] = spec.split("@");
  const i = (tags ?? "").split(",").indexOf(name);
  if (i === -1 || !tuples) return null;
  const options = tuples.split(";").map((t) => t.split(",")[i]).filter(Boolean);
  const ranges = options.map((o) => o.split("..").map(Number));
  if (ranges.some((r) => r.some(Number.isNaN))) return null;
  const candidates = ranges.map(([lo, hi = lo]) => Math.min(hi, Math.max(lo, want)));
  return candidates.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0] ?? null;
}

/** Reads each character's advance width, in em, from a TrueType or OpenType file. */
export function readAdvances(buf: ArrayBuffer, chars: string[]): Record<string, number> {
  const v = new DataView(buf);
  const tables = new Map<string, number>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const at = 12 + i * 16;
    tables.set(String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3)), v.getUint32(at + 8));
  }
  const [head, hhea, hmtx, cmap] = ["head", "hhea", "hmtx", "cmap"].map((t) => {
    const at = tables.get(t);
    if (at === undefined) throw new Error(`Font has no ${t} table`);
    return at;
  });
  const unitsPerEm = v.getUint16(head + 18);
  const metrics = v.getUint16(hhea + 34);

  // Format 4 covers the basic plane and format 12 everything; every Google font has at least one.
  let sub = 0;
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const at = cmap + v.getUint32(cmap + 4 + i * 8 + 4);
    const format = v.getUint16(at);
    if (format === 12 || (format === 4 && !sub)) sub = at;
  }
  if (!sub) throw new Error("Font has no character map this can read");
  const glyph = (code: number) => {
    if (v.getUint16(sub) === 12) {
      for (let i = 0; i < v.getUint32(sub + 12); i++) {
        const g = sub + 16 + i * 12;
        if (code >= v.getUint32(g) && code <= v.getUint32(g + 4)) return v.getUint32(g + 8) + code - v.getUint32(g);
      }
      return 0;
    }
    const seg = v.getUint16(sub + 6);
    for (let i = 0; i < seg; i += 2) {
      if (code > v.getUint16(sub + 14 + i)) continue;
      const start = v.getUint16(sub + 16 + seg + i);
      if (code < start) return 0;
      const delta = v.getUint16(sub + 16 + seg * 2 + i);
      const rangeAt = sub + 16 + seg * 3 + i;
      const range = v.getUint16(rangeAt);
      if (!range) return (code + delta) & 0xffff;
      const g = v.getUint16(rangeAt + range + (code - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };

  const advances: Record<string, number> = {};
  for (const c of chars) {
    const g = glyph(c.codePointAt(0) ?? 0);
    if (g) advances[c] = v.getUint16(hmtx + Math.min(g, metrics - 1) * 4) / unitsPerEm;
  }
  return advances;
}

// Failures throw, so they are never cached.
const fontAdvances = unstable_cache(
  async (family: string, axes: string, chars: string) => {
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}${axes ? `:${axes}` : ""}&text=${encodeURIComponent(chars)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(4000) })).text();
    const file = css.match(/src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)\s*format\('(?:opentype|truetype)'\)/)?.[1];
    if (!file) throw new Error(`No font file for ${family}`);
    const res = await fetch(file, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Font file for ${family}: ${res.status}`);
    return readAdvances(await res.arrayBuffer(), Array.from(chars));
  },
  ["font-advances-v1"],
  { revalidate: 30 * 86400 },
);

// Google's font files come only in the standard widths and weights, while browsers use the exact value.
const WIDTHS = [50, 62.5, 75, 87.5, 100, 112.5, 125, 150];
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

/** The standard values either side of `want`, and how much each counts. */
function blend(want: number | null, stops: number[]): [number | null, number][] {
  if (want === null) return [[null, 1]];
  const below = stops.filter((n) => n <= want).at(-1) ?? stops[0];
  const above = stops.find((n) => n >= want) ?? stops[stops.length - 1];
  if (below === above) return [[below, 1]];
  const share = (want - below) / (above - below);
  return [[below, 1 - share], [above, share]];
}

/** The font files to read for the theme's width and weight: one, or up to four to blend between. */
function fontFiles(font: FontChoice, t: ThemeTokens["type"]) {
  return blend(axis(font.spec, "wdth", t.displayWidth), WIDTHS).flatMap(([wdth, a]) =>
    blend(axis(font.spec, "wght", t.displayWeight), WEIGHTS).map(([wght, b]) => {
      const set = [["wdth", wdth], ["wght", wght]].filter(([, n]) => n !== null);
      return { axes: set.length ? `${set.map(([tag]) => tag).join(",")}@${set.map(([, n]) => n).join(",")}` : "", share: a * b };
    }),
  );
}

/**
 * The width of one line in em, laid out the way FitText does it: every letter on its own, so no
 * kerning, the theme's letter spacing after each, and 0.22em for a space. Null when it can't be
 * known, for example when Google Fonts doesn't answer or lacks a character; FitText then measures.
 */
export async function lineWidth(theme: ThemeTokens, text: string, uppercase: boolean): Promise<{ em: number; letters: number[] } | null> {
  const chars = Array.from(text).map((c) => (uppercase ? c.toUpperCase() : c));
  const extra = [...new Set(Array.from(chars.join("")).filter((c) => !COMMON.includes(c)))].sort().join("");
  const font = theme.fonts.display;
  const files = fontFiles(font, theme.type);
  const maps = await Promise.all(files.map((x) => fontAdvances(font.family, x.axes, COMMON + extra))).catch(() => null);
  if (!maps) return null;
  const letters: number[] = [];
  for (const c of chars) {
    if (c === " ") letters.push(0.22);
    else if (maps.some((m) => m[c] === undefined)) return null;
    else letters.push(maps.reduce((sum, m, i) => sum + m[c] * files[i].share, theme.type.displayTracking));
  }
  const em = letters.reduce((a, b) => a + b, 0);
  return em > 0 ? { em, letters } : null;
}
