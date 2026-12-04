import { DEFAULT_SITE } from "./defaults";
import { SITE_PART_SCHEMAS, type EditableSiteKey, type SiteData } from "./schema";

type Plain = Record<string, unknown>;

function isPlain(v: unknown): v is Plain {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Merges stored data over defaults so new settings get sensible values on old data. Arrays are replaced whole. */
export function deepMerge<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base;
  if (Array.isArray(base)) return (Array.isArray(patch) ? patch : base) as T;
  if (isPlain(base)) {
    if (!isPlain(patch)) return base;
    const out: Plain = { ...base };
    for (const key of Object.keys(patch)) {
      const b = (base as Plain)[key];
      out[key] = b === undefined ? patch[key] : deepMerge(b, patch[key]);
    }
    return out as T;
  }
  if (base === null || patch === null) return patch as T;
  return (typeof patch === typeof base ? patch : base) as T;
}

/** Turns whatever is stored into a complete, valid SiteData. Invalid parts fall back to defaults. */
export function normalizeSite(raw: unknown): SiteData {
  const merged = deepMerge(DEFAULT_SITE, raw) as SiteData;
  const out = { ...merged } as Record<string, unknown>;
  for (const key of Object.keys(SITE_PART_SCHEMAS) as EditableSiteKey[]) {
    const result = SITE_PART_SCHEMAS[key].safeParse(merged[key]);
    if (result.success) {
      out[key] = result.data;
    } else {
      console.warn(`[site] Stored "${key}" is invalid, using defaults:`, result.error.issues[0]?.message);
      out[key] = DEFAULT_SITE[key];
    }
  }
  out.version = 1;
  return out as SiteData;
}
