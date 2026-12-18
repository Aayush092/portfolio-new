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

/** One part of the site, merged over its defaults and validated. Invalid data falls back to the defaults. */
export function normalizePart<K extends EditableSiteKey>(key: K, raw: unknown): SiteData[K] {
  const result = SITE_PART_SCHEMAS[key].safeParse(deepMerge(DEFAULT_SITE[key], raw));
  if (result.success) return result.data as SiteData[K];
  console.warn(`[site] Stored "${key}" is invalid, using defaults:`, result.error.issues[0]?.message);
  return DEFAULT_SITE[key];
}

/** Turns whatever is stored into a complete, valid SiteData. Invalid parts fall back to defaults. */
export function normalizeSite(raw: unknown): SiteData {
  const out = { ...deepMerge(DEFAULT_SITE, raw) } as Record<string, unknown>;
  for (const key of Object.keys(SITE_PART_SCHEMAS) as EditableSiteKey[]) out[key] = normalizePart(key, isPlain(raw) ? raw[key] : undefined);
  out.version = 1;
  return out as SiteData;
}
