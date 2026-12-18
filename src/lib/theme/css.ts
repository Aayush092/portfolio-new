import { alpha, mix } from "@/lib/color";
import type { FontChoice, Palette, ThemeTokens } from "@/lib/site/schema";
import { fontStack, googleFontsHref } from "./fonts";

function paletteVars(p: Palette) {
  return [
    `--c-bg:${p.bg}`,
    `--c-surface:${p.surface}`,
    `--c-text:${p.text}`,
    `--c-muted:${p.muted}`,
    `--c-line:${p.line}`,
    `--c-line-soft:${mix(p.line, p.bg, 0.55)}`,
    `--c-accent:${p.accent}`,
    `--c-accent-text:${p.accentText}`,
    `--c-accent-soft:${alpha(p.accent, 0.16)}`,
    `--c-text-soft:${alpha(p.text, 0.08)}`,
    `--c-overlay:${alpha(p.bg, 0.72)}`,
  ].join(";");
}

const DENSITY = {
  compact: "clamp(56px, 7vw, 92px)",
  regular: "clamp(72px, 9.5vw, 136px)",
  airy: "clamp(96px, 13vw, 184px)",
} as const;

const MOTION = { off: 0, subtle: 0.7, expressive: 1 } as const;

function px(n: number) {
  return `${Math.round(n * 100) / 100}px`;
}

/** Fluid size between 62% of the target on phones and the target at 1440px wide. */
function fluid(size: number) {
  const min = Math.max(16, size * 0.62);
  const vw = (size / 1440) * 100;
  return `clamp(${px(min)}, ${Math.round(vw * 100) / 100}vw, ${px(size)})`;
}

export function themeCss(t: ThemeTokens) {
  const steps = [1, 2, 3, 4, 5, 6].map((n) => `--t-${n}:${fluid(t.type.bodySize * Math.pow(t.type.scale, n))}`);
  const underline = t.effects.underline === "thick" ? "0.11em" : t.effects.underline === "thin" ? "1px" : "0px";
  const base = [
    `--f-display:${fontStack(t.fonts.display)}`,
    `--f-body:${fontStack(t.fonts.body)}`,
    `--f-mono:${fontStack(t.fonts.mono)}`,
    `--fw-display:${t.type.displayWeight}`,
    `--tr-display:${t.type.displayTracking}em`,
    `--lh-display:${t.type.displayLeading}`,
    `--tt-display:${t.type.displayCase}`,
    `--fs-display:${t.type.displayWidth}%`,
    `--fs-body:${px(t.type.bodySize)}`,
    `--lh-body:${t.type.lineHeight}`,
    ...steps,
    `--radius:${px(t.shape.radius)}`,
    `--radius-sm:${px(Math.round(t.shape.radius * 0.6))}`,
    `--radius-lg:${px(Math.round(t.shape.radius * 1.5))}`,
    `--bw:${px(t.shape.border)}`,
    `--maxw:${px(t.space.maxWidth)}`,
    `--gutter:clamp(20px, 3vw, 40px)`,
    `--sp-section:${DENSITY[t.space.density]}`,
    `--motion-k:${MOTION[t.motion.level]}`,
    `--ul-thickness:${underline}`,
  ].join(";");

  const light = paletteVars(t.light);
  const dark = paletteVars(t.dark);
  let css = `:root{${base}}`;
  if (!t.allowToggle) {
    // Visitors can't switch, so a saved preference is ignored.
    if (t.mode === "dark") css += `:root{${dark};color-scheme:dark}`;
    else if (t.mode === "light") css += `:root{${light};color-scheme:light}`;
    else css += `:root{${light};color-scheme:light}@media (prefers-color-scheme: dark){:root{${dark};color-scheme:dark}}`;
  } else if (t.mode === "dark") {
    css += `:root{${dark};color-scheme:dark}:root[data-theme="light"]{${light};color-scheme:light}`;
  } else if (t.mode === "light") {
    css += `:root{${light};color-scheme:light}:root[data-theme="dark"]{${dark};color-scheme:dark}`;
  } else {
    css += `:root{${light};color-scheme:light}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${dark};color-scheme:dark}}:root[data-theme="dark"]{${dark};color-scheme:dark}`;
  }
  return css + darkRules(t);
}

// Colour bands in dark mode. A band keeps its own colour in --field; these set what it renders as.
const DIM = "--f-bg:color-mix(in oklab,var(--field) 30%,var(--c-bg));--f-fg:color-mix(in oklab,var(--field) 38%,#fff)";
const INK = "--f-bg:var(--c-bg);--f-fg:color-mix(in oklab,var(--field) 72%,#fff)";
const SURFACE = "--f-bg:var(--c-surface);--f-fg:var(--c-text)";

/** Wraps rules so they only apply while the site is in dark mode, however dark mode was reached. */
function inDark(t: ThemeTokens, rules: string) {
  if (!rules) return "";
  const scoped = (prefix: string) =>
    rules
      .split("}")
      .filter((r) => r.trim())
      .map((r) => {
        const [sel, body] = r.split("{");
        return `${sel
          .split(",")
          .map((s) => `${prefix} ${s.trim()}`)
          .join(",")}{${body}}`;
      })
      .join("");
  if (!t.allowToggle) {
    if (t.mode === "dark") return scoped(":root");
    if (t.mode === "system") return `@media (prefers-color-scheme: dark){${scoped(":root")}}`;
    return "";
  }
  if (t.mode === "dark") return scoped(':root:not([data-theme="light"])');
  if (t.mode === "light") return scoped(':root[data-theme="dark"]');
  return `@media (prefers-color-scheme: dark){${scoped(':root:not([data-theme="light"])')}}${scoped(':root[data-theme="dark"]')}`;
}

function darkRules(t: ThemeTokens) {
  const d = t.darkMode;
  let rules = "";
  const edge = "box-shadow:inset 0 1px 0 color-mix(in oklab,var(--field) 40%,transparent)";
  if (d.fields === "dim") rules += `.field,.tone{${DIM}}`;
  else if (d.fields === "ink") rules += `.field,.tone{${INK}}.field:not(.footer){${edge}}`;
  else if (d.fields === "auto") {
    rules += `[data-field="accent"]{${INK}}.field[data-field="accent"]:not(.footer){${edge}}`;
    rules += `[data-field="inverted"]{${SURFACE}}`;
    rules += `[data-field="project"],[data-field="custom"]{${DIM}}`;
  }
  if (d.dimImages) {
    rules += `.site .frame .media,.site .window-body .media,.site .b-frame .media,.site .windex-shot .media{filter:brightness(.8) saturate(.92)}`;
    rules += `.site a:hover .media,.site .panel:hover .media{filter:none}`;
  }
  return inDark(t, rules);
}

/**
 * The same font in a single weight, a file less than half the size of the one that holds them all.
 * (Asking for two weights already gets the full file.) Left alone for a weight between the standard ones.
 */
function oneWeight(font: FontChoice, wanted: number): FontChoice {
  const [tags, values] = font.spec.split("@");
  const range = values?.split(",")[tags.split(",").indexOf("wght")]?.match(/^(\d+)\.\.(\d+)$/);
  if (!range) return font;
  const weight = Math.min(Number(range[2]), Math.max(Number(range[1]), wanted));
  return weight % 100 === 0 ? { ...font, spec: `wght@${weight}` } : font;
}

export function themeFontsHref(t: ThemeTokens) {
  // Headlines all use the theme's weight, and code the regular one. Fonts with a width axis animate it, so they stay whole.
  const display = t.fonts.display.wdth ? t.fonts.display : oneWeight(t.fonts.display, t.type.displayWeight);
  return googleFontsHref([display, t.fonts.body, oneWeight(t.fonts.mono, 400)]);
}

