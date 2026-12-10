"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSitePart } from "@/app/admin/actions/site";
import { Icon } from "@/components/Icon";
import type { MediaDTO } from "@/lib/content/types";
import type { SeoConfig, ThemeTokens } from "@/lib/site/schema";
import { fontStack } from "@/lib/theme/fonts";
import { MediaPicker } from "./media";
import { useToast } from "./Toaster";
import { Field, Input, PageHeader, Panel, SaveBar, Segmented, Textarea, ToggleRow, useDraft } from "./ui";

export type SeoCheck = { ok: boolean; label: string; detail: string; href?: string };

export function SeoEditor({ initial, ogImage, siteUrl, name, headline, theme, checks }: { initial: SeoConfig; ogImage: MediaDTO | null; siteUrl: string; name: string; headline: string; theme: ThemeTokens; checks: SeoCheck[] }) {
  const d = useDraft(initial);
  const s = d.value;
  const [image, setImage] = useState(ogImage);
  const [saving, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const pal = theme.mode === "dark" ? theme.dark : theme.light;
  const passed = checks.filter((c) => c.ok).length;

  return (
    <>
      <PageHeader title="SEO and sharing" description="How your site appears in search results and when people share a link." />
      <div className="grid">
        <div className="span-7 stack">
          <Panel title="Search results">
            <div className="fields">
              <div className="fields-2">
                <Field label="Site name">
                  <Input value={s.siteName} onChange={(e) => d.set({ ...s, siteName: e.target.value })} />
                </Field>
                <Field label="Title pattern" hint="%s is replaced by each page's title.">
                  <Input value={s.titleTemplate} onChange={(e) => d.set({ ...s, titleTemplate: e.target.value })} />
                </Field>
              </div>
              <Field label="Home page title" count={s.defaultTitle.length} max={60}>
                <Input value={s.defaultTitle} onChange={(e) => d.set({ ...s, defaultTitle: e.target.value })} />
              </Field>
              <Field label="Description" count={s.description.length} max={160} hint="One or two sentences about you and your work.">
                <Textarea value={s.description} rows={3} onChange={(e) => d.set({ ...s, description: e.target.value })} />
              </Field>
              <Field label="Keywords" optional hint="Comma separated. Most search engines ignore these, some site search tools don't.">
                <Input value={s.keywords} onChange={(e) => d.set({ ...s, keywords: e.target.value })} />
              </Field>
              <div className="fields-2">
                <Field label="Work page title">
                  <Input value={s.workTitle} onChange={(e) => d.set({ ...s, workTitle: e.target.value })} />
                </Field>
                <Field label="Work page description" optional>
                  <Input value={s.workDescription} onChange={(e) => d.set({ ...s, workDescription: e.target.value })} />
                </Field>
              </div>
            </div>
          </Panel>
          <Panel title="Sharing">
            <div className="fields">
              <Field label="Share image">
                <Segmented
                  full
                  label="Share image"
                  value={s.shareStyle}
                  onChange={(v) => d.set({ ...s, shareStyle: v })}
                  options={[
                    { value: "generated", label: "Made from your theme" },
                    { value: "image", label: "Your own image" },
                  ]}
                />
              </Field>
              {s.shareStyle === "image" && (
                <Field label="Image" hint="1200 × 630 works best.">
                  <MediaPicker label="share image" value={image} onChange={(m) => { setImage(m); d.set({ ...s, ogImageId: m?.id ?? null }); }} />
                </Field>
              )}
              <Field label="X / Twitter handle" optional>
                <div className="in-group">
                  <span className="in-affix">@</span>
                  <Input value={s.twitter.replace(/^@/, "")} onChange={(e) => d.set({ ...s, twitter: e.target.value ? `@${e.target.value.replace(/^@/, "")}` : "" })} />
                </div>
              </Field>
            </div>
          </Panel>
          <Panel>
            <ToggleRow title="Allow search engines" hint="Turn off while the site is unfinished. Visitors can still open it." checked={s.indexable} onChange={(v) => d.set({ ...s, indexable: v })} />
          </Panel>
        </div>
        <div className="span-5 stack">
          <Panel title="Google preview">
            <div className="serp">
              <p className="serp-url">{host}</p>
              <p className="serp-title">{(s.defaultTitle || name).slice(0, 64)}</p>
              <p className="serp-desc">{s.description.slice(0, 160) || "Add a description to control what search engines show."}</p>
            </div>
          </Panel>
          <Panel title="Share preview" description="What a link looks like in messages and social posts.">
            <div style={{ overflow: "hidden", borderRadius: 12, boxShadow: "0 0 0 1px var(--a-line)" }}>
              {s.shareStyle === "image" && image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.url} alt="" style={{ display: "block", width: "100%", aspectRatio: "1200 / 630", objectFit: "cover" }} />
              ) : (
                <div style={{ aspectRatio: "1200 / 630", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "6%", background: pal.accent, color: pal.accentText, fontFamily: fontStack(theme.fonts.body) }}>
                  <span style={{ fontSize: 11 }}>{name}</span>
                  <span>
                    <span style={{ display: "block", fontFamily: fontStack(theme.fonts.display), fontWeight: theme.type.displayWeight, fontSize: 40, lineHeight: 0.92, letterSpacing: `${theme.type.displayTracking}em`, textTransform: theme.type.displayCase }}>{name}</span>
                    <span style={{ display: "block", marginTop: 8, fontSize: 12, lineHeight: 1.3 }}>{headline}</span>
                  </span>
                </div>
              )}
              <div style={{ padding: "10px 12px", background: "var(--a-sunken)" }}>
                <p className="muted small">{host}</p>
                <p style={{ fontWeight: 650 }}>{s.defaultTitle || name}</p>
                <p className="muted small" style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                  {s.description}
                </p>
              </div>
            </div>
          </Panel>
          <Panel title="Structured data" description="Extra facts for search engines, built from your content. Nothing to fill in.">
            <ul className="stack small" style={{ gap: 6, paddingLeft: 18, listStyle: "disc" }}>
              <li>
                <strong>Home:</strong> a profile page for {name}, with your role, employer, location and linked profiles.
              </li>
              <li>
                <strong>Case studies:</strong> creative works with their year, stack and cover.
              </li>
              <li>
                <strong>Notes:</strong> blog posts with dates, reading time and tags.
              </li>
              <li>
                <strong>Every page:</strong> breadcrumbs, so results show where the page sits.
              </li>
            </ul>
            <p className="muted small" style={{ marginTop: 10 }}>
              {/localhost/.test(siteUrl) ? (
                "Google can test it once the site is online at its real address."
              ) : (
                <a href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(siteUrl)}`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--a-accent-text)" }}>
                  Test it with Google
                </a>
              )}
            </p>
          </Panel>
          <Panel title="Checklist" description={`${passed} of ${checks.length} done`}>
            <div className="stack" style={{ gap: 10 }}>
              {checks.map((c) => (
                <div key={c.label} className="row" style={{ alignItems: "flex-start" }}>
                  <span style={{ display: "grid", placeItems: "center", flex: "none", width: 22, height: 22, borderRadius: "50%", background: c.ok ? "var(--a-ok-soft)" : "var(--a-warn-soft)", color: c.ok ? "var(--a-ok)" : "var(--a-warn)" }}>
                    <Icon name={c.ok ? "check" : "alert"} size={12} strokeWidth={2.6} />
                  </span>
                  <div>
                    <strong style={{ fontWeight: 600 }}>{c.label}</strong>
                    <p className="muted small">
                      {c.detail}{" "}
                      {c.href && !c.ok && (
                        <a href={c.href} style={{ color: "var(--a-accent-text)" }}>
                          Fix it
                        </a>
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
      <SaveBar
        dirty={d.dirty}
        saving={saving}
        onDiscard={d.reset}
        onSave={() =>
          start(async () => {
            const r = await saveSitePart("seo", s);
            if (!r.ok) return toast.error("Couldn't save", r.error);
            d.commit();
            toast.ok("SEO saved", "Publish to update the live site.");
            router.refresh();
          })
        }
      />
    </>
  );
}
