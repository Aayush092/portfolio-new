"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { restoreSiteVersion, undoLastPublish } from "@/app/admin/actions/site";
import { PART_LABELS } from "@/app/admin/actions/_util";
import { useToast } from "./Toaster";
import { Badge, Button, ConfirmDialog, Empty, PageHeader, timeAgo } from "./ui";

export type VersionRow = { id: string; createdAt: string; by: string | null; note: string; changed: string[]; differs: string[]; live: boolean };

const label = (k: string) => PART_LABELS[k as keyof typeof PART_LABELS] ?? k;
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function History({ versions, hasDraft }: { versions: VersionRow[]; hasDraft: boolean }) {
  const [confirm, setConfirm] = useState<{ v: VersionRow; publish: boolean } | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const canUndo = versions.length >= 2;

  return (
    <>
      <PageHeader
        title="History"
        description="Every publish is kept, so you can see what changed and go back. The last 50 are kept. Projects and notes have their own Draft and Published status and aren't part of this history."
        actions={
          canUndo && (
            <Button icon="undo" onClick={() => setUndoOpen(true)}>
              Undo last publish
            </Button>
          )
        }
      />
      <section className="panel" style={{ overflow: "hidden" }}>
        {versions.length === 0 ? (
          <Empty icon="layers" title="No history yet">
            History starts with your next publish. From then on, every publish can be rolled back.
          </Empty>
        ) : (
          <ol className="hist">
            {versions.map((v) => (
              <li key={v.id} className={`hist-row ${v.live ? "is-live" : ""}`}>
                <span className="hist-dot" aria-hidden="true" />
                <div className="hist-main">
                  <p className="hist-when">
                    <strong>{when(v.createdAt)}</strong>
                    <span className="muted small" suppressHydrationWarning>
                      {timeAgo(v.createdAt)}
                      {v.by ? `, by ${v.by}` : ""}
                    </span>
                    {v.live && (
                      <Badge tone="ok" dot>
                        Live now
                      </Badge>
                    )}
                  </p>
                  {v.note && (
                    <p className="small" suppressHydrationWarning>
                      {v.note.replace(/\{\{([^}]+)\}\}/g, (_m, iso: string) => when(iso))}
                    </p>
                  )}
                  <div className="hist-chips">
                    {v.changed.length ? v.changed.map((k) => <span key={k} className="hist-chip">{label(k)}</span>) : !v.note ? <span className="muted small">No setting changes recorded</span> : null}
                  </div>
                  {!v.live && v.differs.length > 0 && <p className="muted small">Going back changes: {v.differs.map(label).join(", ")}</p>}
                  {!v.live && v.differs.length === 0 && <p className="muted small">Same as what is live now.</p>}
                </div>
                {!v.live && (
                  <div className="hist-actions">
                    <Button size="sm" onClick={() => setConfirm({ v, publish: false })} disabled={!v.differs.length}>
                      Restore as draft
                    </Button>
                    <Button size="sm" variant="primary" icon="undo" onClick={() => setConfirm({ v, publish: true })} disabled={!v.differs.length}>
                      Roll back
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.publish ? "Roll the site back to this version?" : "Restore this version as a draft?"}
        description={
          confirm?.publish
            ? `The site goes back to how it was on ${confirm ? when(confirm.v.createdAt) : ""} straight away. This is recorded as a new publish, so you can roll forward again.${hasDraft ? " Your unpublished changes are replaced." : ""}`
            : `Its settings become your unpublished changes, so you can review them before publishing.${hasDraft ? " Your current unpublished changes are replaced." : ""}`
        }
        confirmLabel={confirm?.publish ? "Roll back now" : "Restore as draft"}
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!confirm) return;
            const r = await restoreSiteVersion(confirm.v.id, confirm.publish);
            if (!r.ok) return toast.error("Couldn't restore", r.error);
            toast.ok(confirm.publish ? "Rolled back" : "Restored as unpublished changes", confirm.publish ? "The site is live with that version." : "Review them, then publish.");
            setConfirm(null);
            router.refresh();
          })
        }
      />
      <ConfirmDialog
        open={undoOpen}
        onClose={() => setUndoOpen(false)}
        title="Undo the last publish?"
        description={`The version before it goes live again. This is recorded as a new publish, so you can redo it from here.${hasDraft ? " Your unpublished changes are replaced." : ""}`}
        confirmLabel="Undo last publish"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const r = await undoLastPublish();
            if (!r.ok) return toast.error("Couldn't undo", r.error);
            toast.ok("Publish undone", "The site is back to how it was.");
            setUndoOpen(false);
            router.refresh();
          })
        }
      />
    </>
  );
}

