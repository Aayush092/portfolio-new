import "server-only";
import { createHash } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { DEFAULT_SITE } from "./defaults";
import { normalizePart, normalizeSite } from "./normalize";
import { SITE_PART_SCHEMAS, type EditableSiteKey, type SiteData } from "./schema";

export const CONFIG_ID = "main";
export const TAGS = { site: "site", projects: "projects", media: "media", posts: "posts" } as const;

function asJson(value: unknown) {
  return value as Prisma.InputJsonValue;
}

async function readRow() {
  const row = await db.siteConfig.findUnique({ where: { id: CONFIG_ID } });
  if (row) return row;
  // A first build asks for this from several processes at once, so whoever comes second must not fail.
  await db.siteConfig.createMany({
    data: [{ id: CONFIG_ID, draft: asJson(DEFAULT_SITE), published: asJson(DEFAULT_SITE), publishedAt: new Date() }],
    skipDuplicates: true,
  });
  return db.siteConfig.findUniqueOrThrow({ where: { id: CONFIG_ID } });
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

// While a page renders, its layout and its content both need the settings; they share one read and
// one validation. Server actions run outside a render, where `cache` does nothing, so they always
// read fresh data after a write.
const rowForRender = cache(readRow);

export const getDraftSite = cache(async (): Promise<SiteData> => normalizeSite((await rowForRender()).draft));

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

/** Which editable parts differ between two copies of the site. */
export function changedParts(a: SiteData, b: SiteData) {
  return (Object.keys(SITE_PART_SCHEMAS) as EditableSiteKey[]).filter((k) => stable(a[k]) !== stable(b[k]));
}

/** The same for two stored copies. Parts stored identically can't differ, so only the others are validated. */
export function changedStoredParts(a: unknown, b: unknown) {
  const part = (v: unknown, k: string) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined);
  return (Object.keys(SITE_PART_SCHEMAS) as EditableSiteKey[]).filter((k) => {
    const x = part(a, k);
    const y = part(b, k);
    return stable(x) !== stable(y) && stable(normalizePart(k, x)) !== stable(normalizePart(k, y));
  });
}

export const getDraftStatus = cache(async () => {
  const row = await rowForRender();
  return { changed: changedStoredParts(row.draft, row.published), publishedAt: row.publishedAt?.toISOString() ?? null, updatedAt: row.updatedAt.toISOString() };
});

const KEEP_VERSIONS = 50;

/** Makes every public page read the database again on its next visit. */
export function refreshPublic() {
  // Publishing refreshes everything public, so the owner never sees a stale project list
  // after publishing (projects edited outside the editor are otherwise cached for an hour).
  revalidateTag(TAGS.site, { expire: 0 });
  revalidateTag(TAGS.projects, { expire: 0 });
  revalidateTag(TAGS.media, { expire: 0 });
  revalidateTag(TAGS.posts, { expire: 0 });
}

/** Makes the draft live, and keeps a snapshot of it in the publish history. */
export async function publishDraft(opts: { userId?: string | null; note?: string } = {}) {
  const row = await readRow();
  const draft = normalizeSite(row.draft);
  const published = normalizeSite(row.published);
  const changed = changedParts(draft, published);
  await db.$transaction(async (tx) => {
    // The first publish with history also keeps what was live before it, so it can be undone.
    if ((await tx.siteVersion.count()) === 0) {
      await tx.siteVersion.create({ data: { data: asJson(published), changed: [], note: "What was live before history started", createdAt: row.publishedAt ?? new Date(Date.now() - 1000) } });
    }
    await tx.siteConfig.update({ where: { id: CONFIG_ID }, data: { published: asJson(draft), draft: asJson(draft), publishedAt: new Date() } });
    await tx.siteVersion.create({ data: { data: asJson(draft), changed, note: opts.note ?? "", userId: opts.userId ?? null } });
  });
  const old = await db.siteVersion.findMany({ orderBy: { createdAt: "desc" }, skip: KEEP_VERSIONS, select: { id: true } });
  if (old.length) await db.siteVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
  refreshPublic();
  return { changed };
}

/** Puts an earlier version back: as unpublished changes to review, or live straight away. */
export async function restoreVersion(id: string, opts: { publish: boolean; userId?: string | null; note?: string }) {
  const version = await db.siteVersion.findUniqueOrThrow({ where: { id } });
  const data = normalizeSite(version.data);
  await db.siteConfig.update({ where: { id: CONFIG_ID }, data: { draft: asJson(data) } });
  if (!opts.publish) return { changed: changedParts(data, normalizeSite((await readRow()).published)) };
  // The date is stored as {{ISO}} so the admin can show it in the editor's own time zone.
  return publishDraft({ userId: opts.userId, note: opts.note ?? `Rolled back to the version from {{${version.createdAt.toISOString()}}}` });
}

export async function discardDraft() {
  const row = await readRow();
  await db.siteConfig.update({ where: { id: CONFIG_ID }, data: { draft: row.published ?? asJson(DEFAULT_SITE) } });
}
