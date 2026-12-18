import { NextResponse } from "next/server";

/*
 * Serves the theme's font files from this site. They are Google Fonts files, fetched once and kept,
 * so visitors don't open a second connection to Google: headlines appear sooner, and nobody's visit
 * is shared with a third party. lib/theme/fonts-inline.ts points the stylesheet here.
 */

const FONT_PATH = /^s\/[a-z0-9]+\/v\d+\/[\w-]+\.woff2$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!FONT_PATH.test(path)) return new NextResponse("Not found", { status: 404 });
  const res = await fetch(`https://fonts.gstatic.com/${path}`, { cache: "force-cache", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return new NextResponse("Font unavailable", { status: res?.status === 404 ? 404 : 502 });
  return new NextResponse(await res.arrayBuffer(), {
    // The version is part of the address, so a file never changes.
    headers: { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
