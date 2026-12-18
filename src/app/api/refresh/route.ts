import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { refreshPublic } from "@/lib/site/store";

/**
 * Shows content written straight to the database, which public pages would otherwise cache for up
 * to an hour. `npm run live:push` calls it with a single-use ticket it has just stored in the
 * database, so only someone who can already write there can use it.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { ticket?: unknown } | null;
  const ticket = body?.ticket;
  if (typeof ticket !== "string" || !/^[\w-]{32,64}$/.test(ticket)) return Response.json({ error: "A refresh ticket is needed." }, { status: 400 });
  const { count } = await db.authChallenge.deleteMany({ where: { challenge: ticket, purpose: "refresh", expiresAt: { gt: new Date() } } });
  if (!count) return Response.json({ error: "That ticket was already used or has expired." }, { status: 403 });
  refreshPublic();
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
