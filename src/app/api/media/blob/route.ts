import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getCurrentUser } from "@/lib/auth/session";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES } from "@/lib/storage";

/** Issues short-lived tokens so the browser can upload straight to Vercel Blob. */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => {
        const user = await getCurrentUser();
        if (!user) throw new Error("Sign in to upload files.");
        return { allowedContentTypes: Object.keys(ALLOWED_TYPES), maximumSizeInBytes: MAX_UPLOAD_BYTES, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {
        // The admin records the file itself right after the upload finishes.
      },
    });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
