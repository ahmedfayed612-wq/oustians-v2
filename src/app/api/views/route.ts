import { z } from "zod";
import { gatePathFor, getViewer } from "@/server/viewer";
import { recordViews } from "@/server/ranking";

export const runtime = "nodejs";

const body = z.object({ ids: z.array(z.string().uuid()).min(1).max(50) });

/** Posts the signed-in member has seen, sent in small batches (also while leaving the page). */
export async function POST(req: Request) {
  const v = await getViewer();
  if (!v || gatePathFor(v)) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const d = body.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  await recordViews(v.user.id, v.campus.id, d.data.ids);
  return new Response(null, { status: 204 });
}
