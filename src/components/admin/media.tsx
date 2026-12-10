"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { listMedia, registerBlobMedia, updateMedia } from "@/app/admin/actions/media";
import { Icon } from "@/components/Icon";
import type { MediaDTO } from "@/lib/content/types";
import { useToast } from "./Toaster";
import { Button, Dialog, Empty, formatBytes } from "./ui";

export const StorageCtx = createContext<"local" | "vercel-blob">("local");

export type UploadJob = { id: number; name: string; progress: number; error?: string };

async function imageSize(file: File) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return { width: null, height: null };
  try {
    const bmp = await createImageBitmap(file);
    const r = { width: bmp.width, height: bmp.height };
    bmp.close();
    return r;
  } catch {
    return { width: null, height: null };
  }
}

function xhrUpload(file: File, onProgress: (p: number) => void) {
  return new Promise<MediaDTO>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    xhr.open("POST", "/api/media/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else reject(new Error(body.error ?? "Upload failed."));
      } catch {
        reject(new Error("Upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error. Check your connection and try again."));
    xhr.send(form);
  });
}

let jobSeq = 0;

/** Uploads files with progress, using the local endpoint or direct-to-Blob depending on the storage driver. */
export function useUploader(onDone?: (m: MediaDTO) => void) {
  const driver = useContext(StorageCtx);
  const toast = useToast();
  const [jobs, setJobs] = useState<UploadJob[]>([]);

  const upload = useCallback(
    async (files: File[]) => {
      const results: MediaDTO[] = [];
      for (const file of files) {
        const id = ++jobSeq;
        setJobs((j) => [...j, { id, name: file.name, progress: 0 }]);
        const setP = (p: number) => setJobs((j) => j.map((x) => (x.id === id ? { ...x, progress: p } : x)));
        try {
          let media: MediaDTO;
          if (driver === "vercel-blob") {
            const { upload } = await import("@vercel/blob/client");
            const blob = await upload(file.name, file, { access: "public", handleUploadUrl: "/api/media/blob", onUploadProgress: (e) => setP(e.percentage / 100) });
            const dims = await imageSize(file);
            const r = await registerBlobMedia({ url: blob.url, pathname: blob.pathname, filename: file.name, contentType: file.type, size: file.size, ...dims });
            if (!r.ok) throw new Error(r.error);
            media = r.data;
          } else {
            media = await xhrUpload(file, setP);
          }
          results.push(media);
          onDone?.(media);
          setJobs((j) => j.filter((x) => x.id !== id));
        } catch (err) {
          toast.error(`Couldn't upload ${file.name}`, (err as Error).message);
          setJobs((j) => j.filter((x) => x.id !== id));
        }
      }
      return results;
    },
    [driver, onDone, toast],
  );
  return { upload, jobs };
}

export function UploadJobs({ jobs }: { jobs: UploadJob[] }) {
  if (!jobs.length) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {jobs.map((j) => (
        <div className="uploading" key={j.id}>
          <Icon name="upload" size={16} />
          <span className="small" style={{ width: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {j.name}
          </span>
          <span className="progress">
            <i style={{ width: `${Math.round(j.progress * 100)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function Thumb({ media, className = "", style }: { media: MediaDTO | null; className?: string; style?: React.CSSProperties }) {
  if (!media) return null;
  return (
    <span className={`thumb ${className}`} style={style}>
      {media.mimeType.startsWith("image/") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media.url} alt={media.alt} style={{ objectPosition: `${media.focalX * 100}% ${media.focalY * 100}%` }} />
      ) : media.mimeType.startsWith("video/") ? (
        <video src={media.url} muted />
      ) : (
        <span className="mtile-file">
          <Icon name="file" size={20} />
        </span>
      )}
    </span>
  );
}

/** Images with meaning need a description for screen readers and search engines. */
export function needsAlt(m: MediaDTO | null | undefined) {
  return !!m && m.mimeType.startsWith("image/") && !m.alt.trim();
}

/** A nudge under an image picker when the chosen image has no description, with a quick fix in place. */
export function AltWarning({ media, onFixed }: { media: MediaDTO | null | undefined; onFixed?: (m: MediaDTO) => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const toast = useToast();
  if (!media || !needsAlt(media) || done === media.id) return null;
  const save = async () => {
    if (!text.trim()) return;
    setSaving(true);
    const r = await updateMedia(media.id, { alt: text.trim() });
    setSaving(false);
    if (!r.ok) return toast.error("Couldn't save the description", r.error);
    setDone(media.id);
    setText("");
    onFixed?.(r.data);
    toast.ok("Description saved", "It's used everywhere this image appears.");
  };
  return (
    <div className="alt-warn" role="note">
      <p>
        <Icon name="alert" size={15} /> This image has no description. Screen readers and search engines can&apos;t see it.
      </p>
      <div className="row" style={{ gap: 6 }}>
        <input className="in" value={text} placeholder="Describe what the image shows" aria-label="Image description" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())} />
        <Button size="sm" loading={saving} disabled={!text.trim()} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

function accepts(m: MediaDTO, kind: "image" | "pdf" | "any") {
  if (kind === "image") return m.mimeType.startsWith("image/") || m.mimeType.startsWith("video/");
  if (kind === "pdf") return m.mimeType === "application/pdf";
  return true;
}

/** Choose a file from the media library, or upload a new one. */
export function MediaPicker({ value, onChange, kind = "image", label }: { value: MediaDTO | null; onChange: (m: MediaDTO | null) => void; kind?: "image" | "pdf" | "any"; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mpick">
        {value ? <Thumb media={value} /> : <span className="mpick-empty"><Icon name={kind === "pdf" ? "file" : "image"} size={18} /></span>}
        <div className="mpick-info">
          <strong>{value ? value.filename : "Nothing chosen"}</strong>
          <span className="muted small">{value ? `${value.width ? `${value.width}×${value.height}, ` : ""}${formatBytes(value.size)}` : kind === "pdf" ? "PDF file" : "Image or video"}</span>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          {value ? "Change" : "Choose"}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" iconOnly icon="x" onClick={() => onChange(null)}>
            Remove {label}
          </Button>
        )}
      </div>
      <MediaLibraryDialog open={open} onClose={() => setOpen(false)} kind={kind} selectedId={value?.id ?? null} onPick={(m) => { onChange(m); setOpen(false); }} title={`Choose ${label}`} />
    </>
  );
}

export function MediaLibraryDialog({ open, onClose, onPick, kind, selectedId, title }: { open: boolean; onClose: () => void; onPick: (m: MediaDTO) => void; kind: "image" | "pdf" | "any"; selectedId: string | null; title: string }) {
  const [items, setItems] = useState<MediaDTO[] | null>(null);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { upload, jobs } = useUploader((m) => setItems((list) => [m, ...(list ?? [])]));

  useEffect(() => {
    if (open) listMedia().then(setItems).catch(() => setItems([]));
  }, [open]);

  const shown = (items ?? []).filter((m) => accepts(m, kind) && (!q || `${m.filename} ${m.alt}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <input ref={input} type="file" hidden multiple accept={kind === "pdf" ? "application/pdf" : kind === "image" ? "image/*,video/mp4,video/webm" : undefined} onChange={(e) => e.target.files && upload([...e.target.files])} />
          <Button icon="upload" onClick={() => input.current?.click()} style={{ marginRight: "auto" }}>
            Upload new
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </>
      }
    >
      <div className="stack">
        <div className="in-group">
          <span className="in-affix">
            <Icon name="search" size={15} />
          </span>
          <input className="in" placeholder="Search by name or alt text" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
        </div>
        <UploadJobs jobs={jobs} />
        {items === null ? (
          <p className="muted">Loading…</p>
        ) : shown.length ? (
          <div className="mgrid">
            {shown.map((m) => (
              <button key={m.id} type="button" className={`mtile ${m.id === selectedId ? "is-on" : ""}`} onClick={() => onPick(m)}>
                <span className="mtile-img">
                  <Thumb media={m} style={{ width: "100%", height: "100%", borderRadius: 0, boxShadow: "none" }} />
                </span>
                <span className="mtile-name">{m.filename}</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty icon="image" title="No files yet" action={<Button icon="upload" onClick={() => input.current?.click()}>Upload a file</Button>}>
            Upload images, video or a PDF to use them here.
          </Empty>
        )}
      </div>
    </Dialog>
  );
}
