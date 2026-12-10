"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteMedia, listMedia, mediaUsage, optimiseExistingMedia, updateMedia } from "@/app/admin/actions/media";
import { Icon } from "@/components/Icon";
import type { MediaDTO } from "@/lib/content/types";
import { Thumb, UploadJobs, useUploader } from "./media";
import { useToast } from "./Toaster";
import { Badge, Button, ConfirmDialog, Empty, Field, Input, PageHeader, Portal, Segmented, Textarea, formatBytes, timeAgo } from "./ui";

type Kind = "all" | "image" | "video" | "doc";

function kindOf(m: MediaDTO): Exclude<Kind, "all"> {
  if (m.mimeType.startsWith("image/")) return "image";
  if (m.mimeType.startsWith("video/")) return "video";
  return "doc";
}

function Details({ media, onClose, onSaved, onDeleted }: { media: MediaDTO; onClose: () => void; onSaved: (m: MediaDTO) => void; onDeleted: (id: string) => void }) {
  const [alt, setAlt] = useState(media.alt);
  const [caption, setCaption] = useState(media.caption);
  const [filename, setFilename] = useState(media.filename);
  const [focal, setFocal] = useState({ x: media.focalX, y: media.focalY });
  const [usage, setUsage] = useState<string[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, startSave] = useTransition();
  const [deleting, startDelete] = useTransition();
  const toast = useToast();
  const dirty = alt !== media.alt || caption !== media.caption || filename !== media.filename || focal.x !== media.focalX || focal.y !== media.focalY;

  useEffect(() => {
    setAlt(media.alt);
    setCaption(media.caption);
    setFilename(media.filename);
    setFocal({ x: media.focalX, y: media.focalY });
    setUsage(null);
    mediaUsage(media.id).then(setUsage).catch(() => setUsage([]));
  }, [media]);

  return (
    <motion.aside className="drawer" initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }} transition={{ type: "spring", stiffness: 420, damping: 40 }} aria-label="File details">
      <div className="drawer-head">
        <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{media.filename}</strong>
        <Button size="sm" variant="ghost" iconOnly icon="x" onClick={onClose}>
          Close details
        </Button>
      </div>
      <div className="drawer-body stack">
        {kindOf(media) === "image" ? (
          <div className="f">
            <span className="f-label">Focal point</span>
            <div
              className="focal"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setFocal({ x: Math.round(((e.clientX - r.left) / r.width) * 100) / 100, y: Math.round(((e.clientY - r.top) / r.height) * 100) / 100 });
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media.url} alt="" draggable={false} />
              <span className="focal-dot" style={{ left: `${focal.x * 100}%`, top: `${focal.y * 100}%` }} />
            </div>
            <p className="f-hint">Click the part of the image that must stay visible when it&apos;s cropped.</p>
          </div>
        ) : (
          <Thumb media={media} style={{ width: "100%", aspectRatio: "16 / 10" }} />
        )}
        <Field label="Alt text" hint="Describes the image for people using screen readers. Leave empty only if it's decorative." count={alt.length} max={300}>
          <Textarea value={alt} rows={2} onChange={(e) => setAlt(e.target.value)} />
        </Field>
        <Field label="Default caption" optional>
          <Input value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <Field label="File name">
          <Input value={filename} onChange={(e) => setFilename(e.target.value)} />
        </Field>
        <dl className="meta-list">
          <dt>Type</dt>
          <dd>{media.mimeType}</dd>
          <dt>Size</dt>
          <dd>
            {formatBytes(media.size)}
            {media.originalSize && media.originalSize > media.size ? <span className="muted"> (was {formatBytes(media.originalSize)}, location data removed)</span> : null}
          </dd>
          {media.width && (
            <>
              <dt>Dimensions</dt>
              <dd>
                {media.width} × {media.height}
              </dd>
            </>
          )}
          <dt>Uploaded</dt>
          <dd>{timeAgo(media.createdAt)}</dd>
          <dt>Used in</dt>
          <dd>{usage === null ? "Checking…" : usage.length ? usage.join(", ") : "Not used yet"}</dd>
        </dl>
        <div className="row">
          <Button size="sm" icon="copy" onClick={() => { navigator.clipboard?.writeText(new URL(media.url, window.location.href).href); toast.ok("Link copied"); }}>
            Copy link
          </Button>
          <a className="b b--sm" href={media.url} target="_blank" rel="noopener noreferrer">
            <Icon name="external" size={15} /> Open
          </a>
        </div>
      </div>
      <div className="drawer-foot">
        <Button variant="danger-ghost" icon="trash" onClick={() => setConfirm(true)}>
          Delete
        </Button>
        <Button
          variant="primary"
          disabled={!dirty}
          loading={saving}
          onClick={() =>
            startSave(async () => {
              const r = await updateMedia(media.id, { alt, caption, filename, focalX: focal.x, focalY: focal.y });
              if (!r.ok) return toast.error("Couldn't save", r.error);
              onSaved(r.data);
              toast.ok("File details saved", "Changes show on the site straight away.");
            })
          }
        >
          Save details
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${media.filename}?`}
        description={usage?.length ? `It's used in: ${usage.join(", ")}. Those places will show an empty frame until you choose another file.` : "This permanently removes the file."}
        confirmLabel="Delete file"
        danger
        loading={deleting}
        onConfirm={() =>
          startDelete(async () => {
            const r = await deleteMedia(media.id);
            if (!r.ok) return toast.error("Couldn't delete", r.error);
            onDeleted(media.id);
            toast.ok("File deleted");
          })
        }
      />
    </motion.aside>
  );
}

export function MediaLibrary({ initial, unoptimised }: { initial: MediaDTO[]; unoptimised: number }) {
  const [items, setItems] = useState(initial);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [optimising, startOptimise] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MediaDTO | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { upload, jobs } = useUploader((m) => setItems((list) => [m, ...list]));

  const shown = useMemo(
    () => items.filter((m) => (kind === "all" || kindOf(m) === kind) && (!onlyMissing || (kindOf(m) === "image" && !m.alt)) && (!q || `${m.filename} ${m.alt}`.toLowerCase().includes(q.toLowerCase()))),
    [items, kind, q, onlyMissing],
  );
  const missingAlt = items.filter((m) => kindOf(m) === "image" && !m.alt).length;

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]);
      }}
    >
      <PageHeader
        title="Media"
        description="Images, video and files used across your site. Drop files anywhere on this page to upload."
        actions={
          <>
            <input ref={input} type="file" hidden multiple accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => { if (e.target.files) upload([...e.target.files]); e.target.value = ""; }} />
            {unoptimised > 0 && (
              <Button
                icon="wand"
                loading={optimising}
                title="Shrink large images, convert to WebP where smaller, remove location data and add loading previews"
                onClick={() =>
                  startOptimise(async () => {
                    const r = await optimiseExistingMedia();
                    if (!r.ok) return toast.error("Couldn't optimise", r.error);
                    setItems(await listMedia());
                    router.refresh();
                    toast.ok(`Optimised ${r.data.done} ${r.data.done === 1 ? "image" : "images"}`, r.data.saved ? `Saved ${formatBytes(r.data.saved)}.${r.data.remaining > 0 ? ` ${r.data.remaining} left: run it again.` : ""}` : "They were already as small as they can be.");
                  })
                }
              >
                Optimise {unoptimised} {unoptimised === 1 ? "image" : "images"}
              </Button>
            )}
            <Button variant="primary" icon="upload" onClick={() => input.current?.click()}>
              Upload
            </Button>
          </>
        }
      />
      <div className={`dropzone ${over ? "is-over" : ""}`} style={{ marginBottom: 18 }} onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}>
        <Icon name="upload" size={22} />
        <strong style={{ color: "var(--a-text)" }}>{over ? "Drop to upload" : "Drag files here or click to browse"}</strong>
        <span className="small">JPG, PNG, WebP, AVIF, GIF, SVG, MP4, WebM or PDF, up to 25 MB each. Photos are resized, converted to WebP and have location data removed.</span>
      </div>
      <UploadJobs jobs={jobs} />
      <div className="row-between" style={{ margin: "16px 0 14px", flexWrap: "wrap" }}>
        <div className="row">
          <Segmented<Kind>
            label="File type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: `All ${items.length}` },
              { value: "image", label: "Images" },
              { value: "video", label: "Video" },
              { value: "doc", label: "Documents" },
            ]}
          />
          {(missingAlt > 0 || onlyMissing) && (
            <button type="button" className={`alt-filter ${onlyMissing ? "is-on" : ""}`} aria-pressed={onlyMissing} onClick={() => setOnlyMissing((v) => !v)}>
              <Icon name="alert" size={14} />
              {missingAlt} {missingAlt === 1 ? "image needs" : "images need"} alt text
              {onlyMissing && <Icon name="x" size={13} />}
            </button>
          )}
        </div>
        <div className="in-group" style={{ width: 260 }}>
          <span className="in-affix">
            <Icon name="search" size={15} />
          </span>
          <Input placeholder="Search files" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search files" />
        </div>
      </div>
      {shown.length ? (
        <div className="mgrid">
          {shown.map((m, i) => (
            <motion.button
              key={m.id}
              type="button"
              className={`mtile ${selected?.id === m.id ? "is-on" : ""}`}
              onClick={() => setSelected(m)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.025 }}
            >
              <span className="mtile-img">
                <Thumb media={m} style={{ width: "100%", height: "100%", borderRadius: 0, boxShadow: "none" }} />
                {kindOf(m) === "image" && !m.alt && (
                  <span className="mtile-alt">
                    <Badge tone="warn">No alt text</Badge>
                  </span>
                )}
              </span>
              <span className="mtile-name">{m.filename}</span>
              <span className="mtile-meta">
                {m.width ? `${m.width}×${m.height}, ` : ""}
                {formatBytes(m.size)}
              </span>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty icon="image" title={items.length ? "No files match" : "Your library is empty"}>
            {items.length ? "Try another filter." : "Upload screenshots, photos and your CV to use them across the site."}
          </Empty>
        </div>
      )}
      <Portal>
        <AnimatePresence>
          {selected && (
            <Details
              key={selected.id}
              media={selected}
              onClose={() => setSelected(null)}
              onSaved={(m) => {
                setItems((list) => list.map((x) => (x.id === m.id ? m : x)));
                setSelected(m);
              }}
              onDeleted={(id) => {
                setItems((list) => list.filter((x) => x.id !== id));
                setSelected(null);
              }}
            />
          )}
        </AnimatePresence>
      </Portal>
    </div>
  );
}
