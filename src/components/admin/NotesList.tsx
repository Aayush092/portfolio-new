"use client";

import { useMemo, useState, useTransition } from "react";
import { createPost, deletePost, setPostStatus } from "@/app/admin/actions/posts";
import { Icon } from "@/components/Icon";
import type { PostDTO } from "@/lib/content/types";
import { Thumb } from "./media";
import { useToast } from "./Toaster";
import { Badge, Button, ConfirmDialog, Empty, Input, Menu, PageHeader, Segmented, timeAgo } from "./ui";

type Filter = "all" | "published" | "scheduled" | "draft";

function stateOf(p: PostDTO): Exclude<Filter, "all"> {
  if (p.status === "DRAFT") return "draft";
  return p.publishedAt && new Date(p.publishedAt) > new Date() ? "scheduled" : "published";
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export function NotesList({ initial }: { initial: PostDTO[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<PostDTO | null>(null);
  const [pending, start] = useTransition();
  const [creating, startCreate] = useTransition();
  const toast = useToast();

  const shown = useMemo(
    () => items.filter((p) => (filter === "all" || stateOf(p) === filter) && (!q || `${p.title} ${p.excerpt} ${p.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()))),
    [items, filter, q],
  );

  const toggle = (p: PostDTO) => {
    const status = p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setItems((list) => list.map((x) => (x.id === p.id ? { ...x, status, publishedAt: x.publishedAt ?? new Date().toISOString() } : x)));
    start(async () => {
      const r = await setPostStatus(p.id, status);
      if (!r.ok) {
        toast.error("Couldn't update the note", r.error);
        setItems((list) => list.map((x) => (x.id === p.id ? p : x)));
      } else toast.ok(status === "PUBLISHED" ? `${p.title} is live` : `${p.title} is now a draft`);
    });
  };

  return (
    <>
      <PageHeader
        title="Writing"
        description="Short notes and articles. Published notes appear on /notes, in the RSS feed and, if you add the Notes section, on the home page."
        actions={
          <Button variant="primary" icon="plus" loading={creating} onClick={() => startCreate(() => createPost())}>
            New note
          </Button>
        }
      />
      <div className="row-between" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <Segmented<Filter>
          label="Filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All ${items.length}` },
            { value: "published", label: "Published" },
            { value: "scheduled", label: "Scheduled" },
            { value: "draft", label: "Drafts" },
          ]}
        />
        <div className="in-group" style={{ width: 280 }}>
          <span className="in-affix">
            <Icon name="search" size={15} />
          </span>
          <Input placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" />
        </div>
      </div>
      <section className="panel" style={{ overflow: "hidden" }}>
        <div className="note-row proj-head" aria-hidden="true">
          <span />
          <span>Note</span>
          <span>Status</span>
          <span>Date</span>
          <span>Updated</span>
          <span />
        </div>
        {shown.length === 0 ? (
          <Empty
            icon="pencil"
            title={items.length ? "No notes match" : "No notes yet"}
            action={!items.length && (
              <Button variant="primary" icon="plus" onClick={() => startCreate(() => createPost())}>
                Write your first note
              </Button>
            )}
          >
            {items.length ? "Try another filter or search." : "Notes are a good place for short write-ups: a bug you chased down, a tool you like, what you learned on a project."}
          </Empty>
        ) : (
          shown.map((p) => {
            const st = stateOf(p);
            return (
              <div className="note-row" key={p.id}>
                <a href={`/admin/notes/${p.id}`} className="thumb" style={{ width: 72, height: 48, background: "var(--a-sunken)" }} aria-hidden="true" tabIndex={-1}>
                  {p.cover ? <Thumb media={p.cover} style={{ width: "100%", height: "100%", borderRadius: 0, boxShadow: "none" }} /> : <Icon name="text" size={18} />}
                </a>
                <div style={{ minWidth: 0 }}>
                  <a className="proj-title" href={`/admin/notes/${p.id}`}>
                    {p.title}
                  </a>
                  <p className="proj-sum">
                    {p.minutes} min read{p.tags.length ? ` · ${p.tags.join(", ")}` : ""}
                  </p>
                </div>
                <span>
                  {st === "published" ? (
                    <Badge tone="ok" dot>
                      Published
                    </Badge>
                  ) : st === "scheduled" ? (
                    <Badge tone="accent" dot>
                      Scheduled
                    </Badge>
                  ) : (
                    <Badge dot>Draft</Badge>
                  )}
                </span>
                <span className="muted small">{day(p.publishedAt)}</span>
                <span className="muted small" suppressHydrationWarning>
                  {timeAgo(p.updatedAt)}
                </span>
                <span className="row" style={{ justifyContent: "flex-end" }}>
                  <Menu
                    trigger={(t) => (
                      <Button size="sm" variant="ghost" iconOnly icon="more" {...t}>
                        Actions for {p.title}
                      </Button>
                    )}
                  >
                    {(close) => (
                      <>
                        <a href={`/admin/notes/${p.id}`}>
                          <Icon name="pencil" size={16} /> Edit
                        </a>
                        <a href={st === "published" ? `/notes/${p.slug}` : `/api/preview?path=/notes/${p.slug}`} target="_blank" rel="noopener noreferrer" onClick={close}>
                          <Icon name={st === "published" ? "arrowUpRight" : "eye"} size={16} /> {st === "published" ? "View on site" : "Preview"}
                        </a>
                        <button type="button" onClick={() => { close(); toggle(p); }}>
                          <Icon name={p.status === "PUBLISHED" ? "eyeOff" : "send"} size={16} /> {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </button>
                        <div className="menu-sep" />
                        <button type="button" className="danger" onClick={() => { close(); setConfirm(p); }}>
                          <Icon name="trash" size={16} /> Delete
                        </button>
                      </>
                    )}
                  </Menu>
                </span>
              </div>
            );
          })
        )}
      </section>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete ${confirm?.title}?`}
        description="The note is removed from the site and the feed. Its images stay in the media library. This can't be undone."
        confirmLabel="Delete note"
        danger
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!confirm) return;
            const r = await deletePost(confirm.id);
            if (!r.ok) return toast.error("Couldn't delete", r.error);
            setItems((list) => list.filter((x) => x.id !== confirm.id));
            toast.ok(`${confirm.title} deleted`);
            setConfirm(null);
          })
        }
      />
    </>
  );
}
