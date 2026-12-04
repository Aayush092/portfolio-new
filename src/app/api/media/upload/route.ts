import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { getCurrentUser } from "@/lib/auth/session";
import { toMediaDTO } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, measure, storageDriver, storeLocal } from "@/lib/storage";

/** Uploads for the local storage driver. On Vercel, files go straight to Blob storage instead. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to upload files." }, { status: 401 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Upload refused." }, { status: 403 });
  if (storageDriver() !== "local") return Response.json({ error: "This site stores files in Vercel Blob. Upload from the media library." }, { status: 400 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Couldn't read the upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose a file to upload." }, { status: 400 });
  if (!(file.type in ALLOWED_TYPES)) return Response.json({ error: `${file.name}: that file type isn't supported. Use JPG, PNG, WebP, AVIF, GIF, SVG, PDF, MP4 or WebM.` }, { status: 415 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: `${file.name} is larger than 25 MB.` }, { status: 413 });

  const buf = Buffer.from(await file.arrayBuffer());
  const { width, height } = measure(buf, file.type);
  const stored = await storeLocal(buf, file.name, file.type);
  const row = await db.media.create({
    data: { ...stored, filename: file.name.slice(0, 160), mimeType: file.type, size: file.size, width, height },
  });
  await logActivity(user.id, "Uploaded a file", file.name);
  revalidatePath("/admin/media");
  return Response.json(toMediaDTO(row));
}
