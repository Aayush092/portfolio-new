"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProject, saveProject, suggestSlug } from "@/app/admin/actions/projects";
import { Icon } from "@/components/Icon";
import { readableOn } from "@/lib/color";
import type { MediaDTO, ProjectDTO } from "@/lib/content/types";
import { BlockEditor } from "./BlockEditor";
import { AltWarning, MediaPicker } from "./media";
import { useToast } from "./Toaster";
import { Badge, Button, ChipInput, ColorField, ConfirmDialog, Field, Input, Panel, SaveBar, Segmented, Textarea, ToggleRow, timeAgo, useDraft } from "./ui";

const COLOURS = ["#2142D9", "#B9D46C", "#F6B3C2", "#EF5B3B", "#8FD6C9", "#FFD23F", "#14213A", "#5B47E0"];

export function ProjectEditor({ project, media: initialMedia, siteUrl, suggestions }: { project: ProjectDTO; media: Record<string, MediaDTO>; siteUrl: string; suggestions: string[] }) {
  const toForm = (p: ProjectDTO) => ({
    title: p.title,
    slug: p.slug,
    summary: p.summary,
    intro: p.intro,
    client: p.client,
    year: p.year,
    role: p.role,
    team: p.team,
    timeline: p.timeline,
    stack: p.stack,
    tags: p.tags,
    color: p.color,
    coverId: p.cover?.id ?? null,
    blocks: p.blocks,
    status: p.status,
    featured: p.featured,
    liveUrl: p.liveUrl ?? "",
    repoUrl: p.repoUrl ?? "",
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
  });
  const d = useDraft(toForm(project));
  const f = d.value;
  const [media, setMedia] = useState<Record<string, MediaDTO>>({ ...initialMedia, ...(project.cover ? { [project.cover.id]: project.cover } : {}) });
  const [saving, startSave] = useTransition();
  const [updatedAt, setUpdatedAt] = useState(project.updatedAt);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const addMedia = (m: MediaDTO) => setMedia((x) => ({ ...x, [m.id]: m }));

  const save = () =>
    startSave(async () => {
      const r = await saveProject(project.id, f);
      if (!r.ok) return toast.error("Couldn't save the project", r.error);
      d.commit(toForm(r.data));
      setUpdatedAt(r.data.updatedAt);
      toast.ok(r.data.status === "PUBLISHED" ? "Saved. Changes are live." : "Saved as a draft");
      router.refresh();
    });

  const path = `/work/${f.slug}`;
  const seoTitle = f.seoTitle || f.title;
  const seoDesc = f.seoDescription || f.summary;

  return (
    <>
      <div className="row-between" style={{ marginBottom: 18, flexWrap: "wrap" }}>
        <a className="ph-back" href="/admin/projects" style={{ margin: 0 }}>
          <Icon name="arrowLeft" size={14} /> All projects
        </a>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <span className="muted small" suppressHydrationWarning>
            Saved {timeAgo(updatedAt)}
          </span>
          {project.status === "PUBLISHED" ? <Badge tone="ok" dot>Live</Badge> : <Badge dot>Draft</Badge>}
          <a className="b b--sm" href={`/api/preview?path=${encodeURIComponent(`/work/${project.slug}`)}`} target="_blank" rel="noopener noreferrer">
            <Icon name="eye" size={15} /> Preview
          </a>
        </div>
      </div>

      <div className="editor">
        <div className="stack">
          <div>
            <input className="in-title" value={f.title} onChange={(e) => d.set({ ...f, title: e.target.value })} placeholder="Project name" aria-label="Project name" />
            <Textarea
              value={f.summary}
              rows={2}
              placeholder="One line about the project. Shown on the home page and in lists."
              onChange={(e) => d.set({ ...f, summary: e.target.value })}
              aria-label="Summary"
              style={{ marginTop: 8, fontSize: 16, boxShadow: "none", padding: "4px 0", background: "transparent", minHeight: 0 }}
            />
          </div>
          <Panel title="Introduction" description="The opening paragraph of the case study. Falls back to the summary.">
            <Textarea value={f.intro} rows={3} onChange={(e) => d.set({ ...f, intro: e.target.value })} aria-label="Introduction" />
          </Panel>
          <div>
            <div className="row-between" style={{ margin: "8px 0 12px" }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>Case study</h2>
                <p className="muted small">Headings start new parts of the story and build the contents list.</p>
              </div>
              <Badge>{f.blocks.length} blocks</Badge>
            </div>
            <BlockEditor blocks={f.blocks} onChange={(blocks) => d.set({ ...f, blocks })} media={media} onMedia={addMedia} />
          </div>
        </div>

        <aside className="editor-side">
          <Panel title="Visibility">
            <div className="stack" style={{ gap: 6 }}>
              <Segmented
                full
                label="Status"
                value={f.status}
                onChange={(s) => d.set({ ...f, status: s })}
                options={[
                  { value: "DRAFT", label: "Draft" },
                  { value: "PUBLISHED", label: "Published" },
                ]}
              />
              <ToggleRow title="Feature on home page" hint="Featured projects appear in the Selected work section." checked={f.featured} onChange={(v) => d.set({ ...f, featured: v })} />
            </div>
          </Panel>

          <Panel title="Address">
            <Field label="URL slug" hint={`${siteUrl.replace(/^https?:\/\//, "")}${path}`}>
              <div className="in-group">
                <span className="in-affix">/work/</span>
                <Input value={f.slug} onChange={(e) => d.set({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") })} />
                <Button size="sm" variant="ghost" iconOnly icon="refresh" title="Make from the title" onClick={async () => d.set({ ...f, slug: await suggestSlug(f.title, project.id) })}>
                  Make from the title
                </Button>
              </div>
            </Field>
          </Panel>

          <Panel title="Look">
            <div className="stack">
              <Field label="Project colour" hint="Used for its panel, page header and transition.">
                <ColorField label="Project colour" value={f.color} swatches={COLOURS} onChange={(c) => d.set({ ...f, color: c })} />
              </Field>
              <div style={{ padding: "18px 16px", borderRadius: 10, background: f.color, color: readableOn(f.color), fontWeight: 800, fontSize: 22, letterSpacing: "-0.01em" }} aria-hidden="true">
                {f.title || "Project"}
              </div>
              <Field label="Cover image">
                <MediaPicker label="cover image" value={f.coverId ? (media[f.coverId] ?? null) : null} onChange={(m) => { if (m) addMedia(m); d.set({ ...f, coverId: m?.id ?? null }); }} />
              </Field>
              <AltWarning media={f.coverId ? media[f.coverId] : null} onFixed={addMedia} />
            </div>
          </Panel>

          <Panel title="Details">
            <div className="fields">
              <div className="fields-2">
                <Field label="Client" optional>
                  <Input value={f.client} onChange={(e) => d.set({ ...f, client: e.target.value })} />
                </Field>
                <Field label="Year" optional>
                  <Input type="number" value={f.year ?? ""} onChange={(e) => d.set({ ...f, year: e.target.value ? Number(e.target.value) : null })} />
                </Field>
              </div>
              <Field label="Your role" optional>
                <Input value={f.role} onChange={(e) => d.set({ ...f, role: e.target.value })} />
              </Field>
              <div className="fields-2">
                <Field label="Team" optional>
                  <Input value={f.team} onChange={(e) => d.set({ ...f, team: e.target.value })} />
                </Field>
                <Field label="Timeline" optional>
                  <Input value={f.timeline} onChange={(e) => d.set({ ...f, timeline: e.target.value })} />
                </Field>
              </div>
              <Field label="Stack" hint="Press Enter or comma after each one.">
                <ChipInput label="Stack" value={f.stack} onChange={(stack) => d.set({ ...f, stack })} placeholder="Next.js, PostgreSQL…" suggestions={suggestions} />
              </Field>
              <Field label="Tags" hint="Groups for the filters on the work page, such as AI or Real-time. Keep to one or two.">
                <ChipInput label="Tags" value={f.tags} onChange={(tags) => d.set({ ...f, tags })} placeholder="Logistics, Open source…" />
              </Field>
            </div>
          </Panel>

          <Panel title="Links">
            <div className="fields">
              <Field label="Live site" optional>
                <Input value={f.liveUrl} placeholder="https://" onChange={(e) => d.set({ ...f, liveUrl: e.target.value })} />
              </Field>
              <Field label="Source code" optional>
                <Input value={f.repoUrl} placeholder="https://github.com/…" onChange={(e) => d.set({ ...f, repoUrl: e.target.value })} />
              </Field>
            </div>
          </Panel>

          <Panel title="Search and sharing">
            <div className="fields">
              <Field label="Page title" optional count={f.seoTitle.length} max={60}>
                <Input value={f.seoTitle} placeholder={f.title} onChange={(e) => d.set({ ...f, seoTitle: e.target.value })} />
              </Field>
              <Field label="Description" optional count={f.seoDescription.length} max={160}>
                <Textarea value={f.seoDescription} rows={3} placeholder={f.summary} onChange={(e) => d.set({ ...f, seoDescription: e.target.value })} />
              </Field>
              <div className="serp" aria-label="Search result preview">
                <p className="serp-url">{`${siteUrl.replace(/^https?:\/\//, "")} › work › ${f.slug}`}</p>
                <p className="serp-title">{seoTitle.slice(0, 64)}</p>
                <p className="serp-desc">{seoDesc.slice(0, 158) || "Add a description to control what search engines show."}</p>
              </div>
            </div>
          </Panel>

          <Button variant="danger-ghost" icon="trash" onClick={() => setConfirmDelete(true)}>
            Delete project
          </Button>
        </aside>
      </div>

      <SaveBar dirty={d.dirty} saving={saving} onSave={save} onDiscard={d.reset} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${project.title}?`}
        description="The project and its case study are removed from the site. Its images stay in the media library."
        confirmLabel="Delete project"
        danger
        loading={deleting}
        onConfirm={() =>
          startDelete(async () => {
            const r = await deleteProject(project.id);
            if (!r.ok) return toast.error("Couldn't delete", r.error);
            toast.ok(`${project.title} deleted`);
            router.push("/admin/projects");
          })
        }
      />
    </>
  );
}
