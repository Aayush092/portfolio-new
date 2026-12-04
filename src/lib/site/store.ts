import "server-only";
import { createHash } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { DEFAULT_SITE } from "./defaults";
import { normalizeSite } from "./normalize";
import { SITE_PART_SCHEMAS, type EditableSiteKey, type SiteData } from "./schema";

export const CONFIG_ID = "main";
export const TAGS = { site: "site", projects: "projects", media: "media" } as const;

function asJson(value: unknown) {
  return value as Prisma.InputJsonValue;
}

async function readRow() {
  const row = await db.siteConfig.findUnique({ where: { id: CONFIG_ID } });
  if (row) return row;
  return db.siteConfig.upsert({
    where: { id: CONFIG_ID },
    update: {},
    create: { id: CONFIG_ID, draft: asJson(DEFAULT_SITE), published: asJson(DEFAULT_SITE), publishedAt: new Date() },
  });
}

/** Every settings path in the defaults. Adding a setting changes it, which changes the cache key below. */
function settingPaths(v: unknown, prefix = ""): string[] {
  if (!v || typeof v !== "object" || Array.isArray(v)) return [prefix];
  return Object.keys(v)
    .sort()
    .flatMap((k) => settingPaths((v as Record<string, unknown>)[k], `${prefix}.${k}`));
}

// The cached value is the normalised site, so its key carries the settings shape. Without it, a
// deploy that adds settings could be served an object cached by the previous build (the data
// cache outlives deployments) and crash reading the new fields.
const SHAPE = createHash("sha1").update(settingPaths(DEFAULT_SITE).join("|")).digest("hex").slice(0, 12);

const readPublished = unstable_cache(async () => normalizeSite((await readRow()).published), ["site-published", SHAPE], {
  tags: [TAGS.site],
  revalidate: 3600,
});

export async function getPublishedSite(): Promise<SiteData> {
  return readPublished();
}

export async function getDraftSite(): Promise<SiteData> {
  return normalizeSite((await readRow()).draft);
}

/** Public pages read the draft while an editor is previewing, otherwise the published copy. */
export async function getSiteForRequest(): Promise<{ site: SiteData; preview: boolean }> {
  const dm = await draftMode();
  if (dm.isEnabled) return { site: await getDraftSite(), preview: true };
  return { site: await getPublishedSite(), preview: false };
}

/** Writes one part of the draft atomically, so two editors saving different parts never clobber each other. */
export async function saveDraftPart<K extends EditableSiteKey>(key: K, value: SiteData[K]) {
  const parsed = SITE_PART_SCHEMAS[key].parse(value);
  await readRow();
  const path = `{${key}}`;
  await db.$executeRaw`UPDATE "SiteConfig" SET "draft" = jsonb_set("draft", ${path}::text[], ${JSON.stringify(parsed)}::jsonb, true), "updatedAt" = now() WHERE "id" = ${CONFIG_ID}`;
  return parsed as SiteData[K];
}

export async function replaceDraft(site: SiteData) {
  await db.siteConfig.update({ where: { id: CONFIG_ID }, data: { draft: asJson(normalizeSite(site)) } });
}

function stable(v: unknown) {
  return JSON.stringify(v);
}

export async function getDraftStatus() {
  const row = await readRow();
  const draft = normalizeSite(row.draft);
  const published = normalizeSite(row.published);
  const changed = (Object.keys(SITE_PART_SCHEMAS) as EditableSiteKey[]).filter((k) => stable(draft[k]) !== stable(published[k]));
  return { changed, publishedAt: row.publishedAt?.toISOString() ?? null, updatedAt: row.updatedAt.toISOString() };
}

export async function publishDraft() {
  const row = await readRow();
  const draft = normalizeSite(row.draft);
  await db.siteConfig.update({
    where: { id: CONFIG_ID },
    data: { published: asJson(draft), draft: asJson(draft), publishedAt: new Date() },
  });
  revalidateTag(TAGS.site, { expire: 0 });
}

export async function discardDraft() {
  const row = await readRow();
  await db.siteConfig.update({ where: { id: CONFIG_ID }, data: { draft: row.published ?? asJson(DEFAULT_SITE) } });
}
