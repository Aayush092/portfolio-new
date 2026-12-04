import { draftMode } from "next/headers";

export async function POST(req: Request) {
  (await draftMode()).disable();
  const back = new URL(req.headers.get("referer") ?? "/", req.url);
  return Response.redirect(new URL(back.pathname, req.url), 303);
}
