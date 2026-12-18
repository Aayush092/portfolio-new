import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { localPath, readLocal } from "@/lib/storage";

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
};

// Smaller files are quicker to read in one go than to stream.
const STREAM_FROM = 512 * 1024;

/** The bytes asked for by a "Range: bytes=…" header: null to send everything, "bad" when out of bounds. */
function parseRange(header: string | null, size: number) {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start > end || start >= size ? ("bad" as const) : { start, end };
}

/** Serves files uploaded with the local storage driver. Large files are streamed, and video can be seeked. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const path = key.map(decodeURIComponent).join("/");
  const full = localPath(path);
  const info = full ? await stat(full).catch(() => null) : null;
  if (!full || !info?.isFile()) return new Response("Not found", { status: 404 });
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; media-src 'self'; sandbox",
  };

  const range = parseRange(req.headers.get("range"), info.size);
  if (range === "bad") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
  if (!range && info.size < STREAM_FROM) {
    const buf = await readLocal(path);
    if (!buf) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Length": String(buf.length) } });
  }
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  const body = Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream<Uint8Array>;
  return new Response(body, {
    status: range ? 206 : 200,
    headers: { ...headers, "Content-Length": String(end - start + 1), ...(range ? { "Content-Range": `bytes ${start}-${end}/${info.size}` } : {}) },
  });
}
