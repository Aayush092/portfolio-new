import type { CSSProperties } from "react";
import { isHex, readableOn } from "@/lib/color";

export type FieldOption = "none" | "accent" | "inverted" | "surface" | "custom";

/** CSS variables for a coloured band. Text colour follows the background automatically. */
export function fieldVars(option: string, custom?: string): CSSProperties | undefined {
  switch (option as FieldOption) {
    case "accent":
      return { "--field": "var(--c-accent)", "--field-fg": "var(--c-accent-text)" } as CSSProperties;
    case "inverted":
      return { "--field": "var(--c-text)", "--field-fg": "var(--c-bg)" } as CSSProperties;
    case "surface":
      return { "--field": "var(--c-surface)", "--field-fg": "var(--c-text)" } as CSSProperties;
    case "custom": {
      const bg = isHex(custom) ? custom : "#000000";
      return { "--field": bg, "--field-fg": readableOn(bg) } as CSSProperties;
    }
    default:
      return undefined;
  }
}

export function colorVars(bg: string): CSSProperties {
  const safe = isHex(bg) ? bg : "#000000";
  return { "--field": safe, "--field-fg": readableOn(safe) } as CSSProperties;
}

/** Props for a coloured band: its colours plus its kind, so dark mode can treat each kind differently. */
export function fieldAttrs(option: string, custom?: string): { style?: CSSProperties; "data-field"?: string } {
  const style = fieldVars(option, custom);
  return style ? { style, "data-field": option } : {};
}

export function projectAttrs(bg: string, extra?: CSSProperties) {
  return { style: { ...colorVars(bg), ...extra } as CSSProperties, "data-field": "project" };
}

/** A link written the way people say it: "github.com/ellis", without the scheme, www or trailing slash. */
export function prettyUrl(url: string, max = 42) {
  const s = url.replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Section anchors like "#work" point at the home page when used on other pages. */
export function resolveHref(href: string, onHome: boolean) {
  if (!href) return "#";
  if (href.startsWith("#")) return onHome ? href : `/${href}`;
  return href;
}

export function isExternal(href: string) {
  return /^https?:\/\//i.test(href);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}
