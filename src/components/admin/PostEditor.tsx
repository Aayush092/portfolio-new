"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deletePost, savePost, suggestPostSlug } from "@/app/admin/actions/posts";
import { Icon } from "@/components/Icon";
import type { MediaDTO, PostDTO } from "@/lib/content/types";
import { BlockEditor } from "./BlockEditor";
import { AltWarning, MediaPicker } from "./media";
import { useToast } from "./Toaster";
import { Badge, Button, ChipInput, ConfirmDialog, Field, Input, Panel, SaveBar, Segmented, Textarea, timeAgo, useDraft } from "./ui";

/** "2026-12-10T14:30" in the editor's own time zone, for a datetime-local input. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostEditor({ post, media: initialMedia, siteUrl, tagSuggestions }: { post: PostDTO; media: Record<string, MediaDTO>; siteUrl: string; tagSuggestions: string[] }) {
  const toForm = (p: PostDTO) => ({
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    blocks: p.blocks,
    tags: p.tags,
    coverId: p.cover?.id ?? null,
    status: p.status,
    publishedAt: toLocalInput(p.publishedAt),
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
  });
  const d = useDraft(toForm(post));
  const f = d.value;
  const [media, setMedia] = useState<Record<string, MediaDTO>>({ ...initialMedia, ...(post.cover ? { [post.cover.id]: post.cover } : {}) });
  const [saving, startSave] = useTransition();
  const [saved, setSaved] = useState(post);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const addMedia = (m: MediaDTO) => setMedia((x) => ({ ...x, [m.id]: m }));

  const scheduled = f.status === "PUBLISHED" && !!f.publishedAt && new Date(f.publishedAt) > new Date();
  const save = () =>
    startSave(async () => {
      const r = await savePost(post.id, { ...f, publishedAt: f.publishedAt ? new Date(f.publishedAt).toISOString() : null });
      if (!r.ok) return toast.error("Couldn't save the note", r.error);
      d.commit(toForm(r.data));
      setSaved(r.data);
      const future = r.data.publishedAt && new Date(r.data.publishedAt) > new Date();
      toast.ok(r.data.status === "PUBLISHED" ? (future ? "Saved. It goes live on the date you set." : "Saved. The note is live.") : "Saved as a draft");
      router.refresh();
    });

  const path = `/notes/${f.slug}`;
  const cover = f.coverId ? (media[f.coverId] ?? null) : null;
  const words = f.blocks.reduce((n, b) => n + ("text" in b ? b.text.split(/\s+/).filter(Boolean).length : 0), 0);

  return (
    <>
      <div className="row-between" style={{ marginBottom: 18, flexWrap: "wrap" }}>
        <a className="ph-back" href="/admin/notes" style={{ margin: 0 }}>
          <Icon name="arrowLeft" size={14} /> All notes
        </a>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <span className="muted small" suppressHydrationWarning>
            Saved {timeAgo(saved.updatedAt)}
          </span>
          {saved.status === "PUBLISHED" ? <Badge tone="ok" dot>Live</Badge> : <Badge dot>Draft</Badge>}
          <a className="b b--sm" href={`/api/preview?path=${encodeURIComponent(`/notes/${saved.slug}`)}`} target="_blank" rel="noopener noreferrer">
            <Icon name="eye" size={15} /> Preview
          </a>
        </div>
      </div>

      <div className="editor">
        <div className="stack">
          <div>
            <input className="in-title" value={f.title} onChange={(e) => d.set({ ...f, title: e.target.value })} placeholder="Note title" aria-label="Note title" />
            <Textarea
              value={f.excerpt}
              rows={2}
              placeholder="A sentence or two about the note. Shown in lists, the feed and search results."
              onChange={(e) => d.set({ ...f, excerpt: e.target.value })}
              aria-label="Excerpt"
              style={{ marginTop: 8, fontSize: 16, boxShadow: "none", padding: "4px 0", background: "transparent", minHeight: 0 }}
            />
          </div>
          <div>
            <div className="row-between" style={{ margin: "8px 0 12px" }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>Note</h2>
                <p className="muted small">Paragraphs, headings, code, images and quotes. Headings build the contents list.</p>
              </div>
              <Badge>
                {words.toLocaleString("en-US")} words · {Math.max(1, Math.round(words / 220))} min
              </Badge>
            </div>
            <BlockEditor blocks={f.blocks} onChange={(blocks) => d.set({ ...f, blocks })} media={media} onMedia={addMedia} />
          </div>
        </div>

        <aside className="editor-side">
          <Panel title="Visibility">
            <div className="stack" style={{ gap: 10 }}>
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
              <Field label="Publish date" optional hint={scheduled ? "In the future: the note stays hidden until then." : "Leave empty to use the moment you publish."}>
                <Input type="datetime-local" value={f.publishedAt} onChange={(e) => d.set({ ...f, publishedAt: e.target.value })} />
              </Field>
            </div>
          </Panel>

          <Panel title="Address">
            <Field label="URL slug" hint={`${siteUrl.replace(/^https?:\/\//, "")}${path}`}>
              <div className="in-group">
                <span className="in-affix">/notes/</span>
                <Input value={f.slug} onChange={(e) => d.set({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") })} />
                <Button size="sm" variant="ghost" iconOnly icon="refresh" title="Make from the title" onClick={async () => d.set({ ...f, slug: await suggestPostSlug(f.title, post.id) })}>
                  Make from the title
                </Button>
              </div>
            </Field>
          </Panel>

          <Panel title="Cover and tags">
            <div className="stack">
              <Field label="Cover image" optional hint="Shown at the top of the note and when it's shared.">
                <MediaPicker label="cover image" value={cover} onChange={(m) => { if (m) addMedia(m); d.set({ ...f, coverId: m?.id ?? null }); }} />
              </Field>
              <AltWarning media={cover} onFixed={addMedia} />
              <Field label="Tags" hint="Press Enter or comma after each one.">
                <ChipInput label="Tags" value={f.tags} onChange={(tags) => d.set({ ...f, tags })} placeholder="Postgres, Debugging…" suggestions={tagSuggestions} />
              </Field>
            </div>
          </Panel>

          <Panel title="Search and sharing">
            <div className="fields">
              <Field label="Page title" optional count={f.seoTitle.length} max={60}>
                <Input value={f.seoTitle} placeholder={f.title} onChange={(e) => d.set({ ...f, seoTitle: e.target.value })} />
              </Field>
              <Field label="Description" optional count={f.seoDescription.length} max={160}>
                <Textarea value={f.seoDescription} rows={3} placeholder={f.excerpt} onChange={(e) => d.set({ ...f, seoDescription: e.target.value })} />
              </Field>
              <div className="serp" aria-label="Search result preview">
                <p className="serp-url">{`${siteUrl.replace(/^https?:\/\//, "")} › notes › ${f.slug}`}</p>
                <p className="serp-title">{(f.seoTitle || f.title).slice(0, 64)}</p>
                <p className="serp-desc">{(f.seoDescription || f.excerpt).slice(0, 158) || "Add an excerpt or description to control what search engines show."}</p>
              </div>
            </div>
          </Panel>

          <Button variant="danger-ghost" icon="trash" onClick={() => setConfirmDelete(true)}>
            Delete note
          </Button>
        </aside>
      </div>

      <SaveBar dirty={d.dirty} saving={saving} onSave={save} onDiscard={d.reset} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${post.title}?`}
        description="The note is removed from the site and the feed. Its images stay in the media library. This can't be undone."
        confirmLabel="Delete note"
        danger
        loading={deleting}
        onConfirm={() =>
          startDelete(async () => {
            const r = await deletePost(post.id);
            if (!r.ok) return toast.error("Couldn't delete", r.error);
            toast.ok(`${post.title} deleted`);
            router.push("/admin/notes");
          })
        }
      />
    </>
  );
}
