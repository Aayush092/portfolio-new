import "server-only";
import sharp from "sharp";

/*
 * Image clean-up on upload:
 *  - turns the picture the right way up and removes all metadata, including camera GPS
 *    location, which phones embed in photos;
 *  - shrinks anything larger than 2560px on its longest side (larger is never shown);
 *  - converts JPEG and PNG to WebP when that is smaller, keeping transparency;
 *  - makes a tiny blurred preview that shows while the full image loads.
 * SVG and GIF (which may be animated) are left alone. next/image still serves resized
 * AVIF/WebP copies per screen size on top of this.
 */

const MAX_SIDE = 2560;
const RASTER = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function canOptimise(mime: string) {
  return RASTER.has(mime);
}

export type Optimised = { buf: Buffer; mime: string; width: number | null; height: number | null; blurData: string | null; originalSize: number; changed: boolean };

export async function optimiseImage(input: Buffer, mime: string): Promise<Optimised> {
  const originalSize = input.length;
  const base = sharp(input, { failOn: "none" });
  const meta = await base.metadata();
  const tooBig = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_SIDE;
  const hasMetadata = !!(meta.exif || meta.iptc || meta.xmp);

  const pipeline = sharp(input, { failOn: "none" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true });
  const webp = await pipeline.clone().webp({ quality: 82, alphaQuality: 90, effort: 4 }).toBuffer({ resolveWithObject: true });

  let buf: Buffer = webp.data;
  let outMime = "image/webp";
  let width = webp.info.width;
  let height = webp.info.height;

  // Keep the original format when WebP doesn't help and nothing else needed fixing.
  if (webp.data.length >= originalSize && !tooBig) {
    if (!hasMetadata) {
      buf = input;
      outMime = mime;
      width = meta.autoOrient?.width ?? meta.width ?? width;
      height = meta.autoOrient?.height ?? meta.height ?? height;
    } else {
      // Same format, re-encoded only to drop the metadata.
      const same = mime === "image/png" ? pipeline.clone().png({ compressionLevel: 9 }) : mime === "image/avif" ? pipeline.clone().avif({ quality: 60 }) : mime === "image/webp" ? pipeline.clone().webp({ quality: 88 }) : pipeline.clone().jpeg({ quality: 88, mozjpeg: true });
      const out = await same.toBuffer({ resolveWithObject: true });
      buf = out.data;
      outMime = mime;
      width = out.info.width;
      height = out.info.height;
    }
  }

  const tiny = await sharp(buf, { failOn: "none" }).resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer().catch(() => null);
  return {
    buf,
    mime: outMime,
    width,
    height,
    blurData: tiny ? `data:image/webp;base64,${tiny.toString("base64")}` : null,
    originalSize,
    changed: buf !== input,
  };
}

export function renameForMime(filename: string, mime: string) {
  if (mime !== "image/webp") return filename;
  return filename.replace(/\.(jpe?g|png|avif)$/i, "") + ".webp";
}
