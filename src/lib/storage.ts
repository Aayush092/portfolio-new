import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";

export const UPLOAD_DIR = path.join(process.cwd(), "storage", "uploads");
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export type StorageDriver = "local" | "vercel-blob";

export function storageDriver(): StorageDriver {
  return process.env.STORAGE_DRIVER === "vercel-blob" ? "vercel-blob" : "local";
}

function safeBase(filename: string) {
  const base = filename.replace(/\.[a-z0-9]+$/i, "");
  return (
    base
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "file"
  );
}

export function objectKey(filename: string, mime: string) {
  const now = new Date();
  const ext = ALLOWED_TYPES[mime] ?? "bin";
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(5).toString("hex")}-${safeBase(filename)}.${ext}`;
}

export function measure(buf: Buffer, mime: string) {
  if (!mime.startsWith("image/")) return { width: null, height: null };
  try {
    const { width, height } = imageSize(new Uint8Array(buf));
    return { width: width ?? null, height: height ?? null };
  } catch {
    return { width: null, height: null };
  }
}

export async function storeLocal(buf: Buffer, filename: string, mime: string) {
  const key = objectKey(filename, mime);
  const full = path.join(UPLOAD_DIR, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf);
  return { url: `/media/${key}`, pathname: key, driver: "local" as const };
}

/** Resolves a stored key to a file path, refusing anything outside the upload folder. */
export function localPath(key: string) {
  const full = path.resolve(UPLOAD_DIR, key);
  if (!full.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) return null;
  return full;
}

export async function readLocal(key: string) {
  const full = localPath(key);
  if (!full) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function deleteStored(file: { driver: string; pathname: string; url: string }) {
  if (file.driver === "vercel-blob") {
    const { del } = await import("@vercel/blob");
    await del(file.url).catch(() => {});
    return;
  }
  const full = localPath(file.pathname);
  if (full) await unlink(full).catch(() => {});
}
