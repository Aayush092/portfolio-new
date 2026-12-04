"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createProject, deleteProject, duplicateProject, reorderProjects, setProjectFlags } from "@/app/admin/actions/projects";
import { Icon } from "@/components/Icon";
import type { ProjectDTO } from "@/lib/content/types";
import { Thumb } from "./media";
import { SortableList } from "./Sortable";
import { useToast } from "./Toaster";
import { Badge, Button, ConfirmDialog, Empty, Input, Menu, PageHeader, Segmented, timeAgo } from "./ui";

type Filter = "all" | "published" | "draft";

export function ProjectsList({ initial }: { initial: ProjectDTO[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<ProjectDTO | null>(null);
  const [pending, start] = useTransition();
  const [creating, startCreate] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const shown = useMemo(
    () =>
      items.filter(
        (p) =>
          (filter === "all" || (filter === "published" ? p.status === "PUBLISHED" : p.status === "DRAFT")) &&
          (!q || `${p.title} ${p.client} ${p.stack.join(" ")}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [items, filter, q],
  );
  const canReorder = filter === "all" && !q;

  const flag = (p: ProjectDTO, patch: { featured?: boolean; status?: "DRAFT" | "PUBLISHED" }) => {
    setItems((list) => list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    start(async () => {
      const r = await setProjectFlags(p.id, patch);
      if (!r.ok) {
        toast.error("Couldn't update the project", r.error);
        setItems((list) => list.map((x) => (x.id === p.id ? p : x)));
      } else if (patch.status) toast.ok(patch.status === "PUBLISHED" ? `${p.title} is live` : `${p.title} is now a draft`);
    });
  };

  const row = (p: ProjectDTO, handle: React.ReactNode) => (
    <div className="proj-row">
      {canReorder ? handle : <span />}
      <a href={`/admin/projects/${p.id}`} className="thumb" style={{ width: 96, height: 60, background: p.color }} aria-hidden="true" tabIndex={-1}>
        {p.cover && <Thumb media={p.cover} style={{ width: "100%", height: "100%", borderRadius: 0, boxShadow: "none" }} />}
      </a>
      <div style={{ minWidth: 0 }}>
        <a className="proj-title" href={`/admin/projects/${p.id}`}>
          {p.title}
        </a>
        <p className="proj-sum">{p.summary || "No summary yet"}</p>
      </div>
      <span>{p.status === "PUBLISHED" ? <Badge tone="ok" dot>Published</Badge> : <Badge dot>Draft</Badge>}</span>
      <span className="muted small">{p.year ?? ""}</span>
      <span className="muted small" suppressHydrationWarning>
        {timeAgo(p.updatedAt)}
      </span>
      <span className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
        <button type="button" className={`star ${p.featured ? "is-on" : ""}`} aria-pressed={p.featured} aria-label={p.featured ? "Remove from featured" : "Feature on the home page"} title={p.featured ? "Featured on the home page" : "Not featured"} onClick={() => flag(p, { featured: !p.featured })}>
          <Icon name="star" size={16} />
        </button>
        <Menu
          trigger={(t) => (
            <Button size="sm" variant="ghost" iconOnly icon="more" {...t}>
              Actions for {p.title}
            </Button>
          )}
        >
          {(close) => (
            <>
              <a href={`/admin/projects/${p.id}`}>
                <Icon name="pencil" size={16} /> Edit
              </a>
              <a href={p.status === "PUBLISHED" ? `/work/${p.slug}` : `/api/preview?path=/work/${p.slug}`} target="_blank" rel="noopener noreferrer" onClick={close}>
                <Icon name={p.status === "PUBLISHED" ? "arrowUpRight" : "eye"} size={16} /> {p.status === "PUBLISHED" ? "View on site" : "Preview"}
              </a>
              <button type="button" onClick={() => { close(); flag(p, { status: p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }); }}>
                <Icon name={p.status === "PUBLISHED" ? "eyeOff" : "send"} size={16} /> {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  start(async () => {
                    const r = await duplicateProject(p.id);
                    if (!r.ok) return toast.error("Couldn't duplicate", r.error);
                    router.push(`/admin/projects/${r.data.id}`);
                  });
                }}
              >
                <Icon name="copy" size={16} /> Duplicate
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

  return (
    <>
      <PageHeader
        title="Projects"
        description="Case studies shown on your site. Drag to change their order; the star features a project on the home page."
        actions={
          <Button variant="primary" icon="plus" loading={creating} onClick={() => startCreate(() => createProject())}>
            New project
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
            { value: "draft", label: "Drafts" },
          ]}
        />
        <div className="in-group" style={{ width: 280 }}>
          <span className="in-affix">
            <Icon name="search" size={15} />
          </span>
          <Input placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
        </div>
      </div>
      <section className="panel" style={{ overflow: "hidden" }}>
        <div className="proj-row proj-head" aria-hidden="true">
          <span />
          <span />
          <span>Project</span>
          <span>Status</span>
          <span>Year</span>
          <span>Updated</span>
          <span />
        </div>
        {shown.length === 0 ? (
          <Empty icon="folder" title={items.length ? "No projects match" : "No projects yet"} action={!items.length && <Button variant="primary" icon="plus" onClick={() => startCreate(() => createProject())}>Create your first project</Button>}>
            {items.length ? "Try another filter or search." : "Add a project to start building case studies."}
          </Empty>
        ) : canReorder ? (
          <SortableList
            items={shown}
            as="div"
            onReorder={(next) => {
              setItems(next);
              start(async () => {
                const r = await reorderProjects(next.map((p) => p.id));
                if (!r.ok) toast.error("Couldn't save the new order", r.error);
              });
            }}
          >
            {(p, handle) => row(p, handle)}
          </SortableList>
        ) : (
          shown.map((p) => <div key={p.id}>{row(p, null)}</div>)
        )}
      </section>
      {pending && <p className="muted small" style={{ marginTop: 10 }}>Saving…</p>}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete ${confirm?.title}?`}
        description="The project and its case study are removed from the site. Its images stay in the media library."
        confirmLabel="Delete project"
        danger
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!confirm) return;
            const r = await deleteProject(confirm.id);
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
