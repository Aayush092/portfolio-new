"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { assertUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { normalizeSite } from "@/lib/site/normalize";
import { SITE_PART_SCHEMAS, ThemeSchema, type EditableSiteKey, type SiteData } from "@/lib/site/schema";
import { discardDraft, getDraftSite, getDraftStatus, publishDraft, replaceDraft, saveDraftPart } from "@/lib/site/store";
import { getPreset } from "@/lib/theme/presets";
import { PART_LABELS, run } from "./_util";

export async function saveSitePart<K extends EditableSiteKey>(key: K, value: SiteData[K]) {
  return run(async () => {
    const user = await assertUser();
    if (!(key in SITE_PART_SCHEMAS)) throw new Error("Unknown setting.");
    const saved = await saveDraftPart(key, value);
    await logActivity(user.id, `Edited ${PART_LABELS[key].toLowerCase()}`);
    revalidatePath("/admin", "layout");
    return { saved, changed: (await getDraftStatus()).changed };
  });
}

export async function publishSite() {
  return run(async () => {
    const user = await assertUser();
    const status = await getDraftStatus();
    await publishDraft();
    revalidatePath("/", "layout");
    await logActivity(user.id, "Published the site", status.changed.map((k) => PART_LABELS[k]).join(", "));
    return { publishedAt: new Date().toISOString() };
  });
}

export async function discardSiteDraft() {
  return run(async () => {
    const user = await assertUser();
    await discardDraft();
    await logActivity(user.id, "Discarded unpublished changes");
    revalidatePath("/admin", "layout");
    return null;
  });
}

export async function applyPreset(presetId: string, withLayout: boolean) {
  return run(async () => {
    const user = await assertUser();
    const preset = getPreset(presetId);
    const draft = await getDraftSite();
    await saveDraftPart("theme", preset.theme);
    if (withLayout) {
      const sections = draft.sections.map((s) => {
        const l = preset.layout[s.type];
        return l ? { ...s, variant: l.variant, options: { ...s.options, ...(l.options ?? {}) } } : s;
      });
      await saveDraftPart("sections", sections);
      await saveDraftPart("caseStudy", { ...draft.caseStudy, variant: preset.caseStudy });
      await saveDraftPart("workPage", { ...draft.workPage, variant: preset.workPage });
    }
    await logActivity(user.id, `Applied the ${preset.name} preset`, withLayout ? "Theme and layout" : "Theme only");
    revalidatePath("/admin", "layout");
    return { theme: preset.theme };
  });
}

export async function listSavedThemes() {
  await assertUser();
  const rows = await db.savedTheme.findMany({ orderBy: { createdAt: "desc" } });
  return rows.flatMap((r) => {
    const t = ThemeSchema.safeParse(r.tokens);
    return t.success ? [{ id: r.id, name: r.name, tokens: t.data, createdAt: r.createdAt.toISOString() }] : [];
  });
}

export async function saveCustomTheme(name: string, tokens: unknown) {
  return run(async () => {
    const user = await assertUser();
    const clean = z.string().trim().min(1, "Name the theme").max(60).parse(name);
    const parsed = ThemeSchema.parse({ ...(tokens as object), name: clean });
    const row = await db.savedTheme.create({ data: { name: clean, tokens: parsed as unknown as Prisma.InputJsonValue } });
    await logActivity(user.id, "Saved a theme", clean);
    return { id: row.id, name: row.name, tokens: parsed, createdAt: row.createdAt.toISOString() };
  });
}

export async function deleteCustomTheme(id: string) {
  return run(async () => {
    await assertUser();
    await db.savedTheme.delete({ where: { id } });
    return null;
  });
}

export async function importSite(json: string) {
  return run(async () => {
    const user = await assertUser("OWNER");
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new Error("That file isn't valid JSON.");
    }
    const site = (raw as { site?: unknown })?.site ?? raw;
    await replaceDraft(normalizeSite(site));
    await logActivity(user.id, "Imported settings", "Saved as unpublished changes");
    revalidatePath("/admin", "layout");
    return null;
  });
}
