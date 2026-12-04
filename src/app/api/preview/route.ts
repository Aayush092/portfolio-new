import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

/** Turns on preview mode for signed-in editors, then opens the requested page. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to preview unpublished changes.", { status: 401 });
  const url = new URL(req.url);
  const path = url.searchParams.get("path") ?? "/";
  const safe = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  (await draftMode()).enable();
  redirect(safe);
}
