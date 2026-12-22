import { z } from "zod";
import { gatePathFor, getViewer } from "@/server/viewer";
import { storeImage } from "@/server/storage";
import { limit } from "@/server/limit";
import { ActionError } from "@/server/viewer";

export const runtime = "nodejs";

const kinds = z.enum(["post", "story", "event", "cover", "avatar"]);

/**
 * Image upload with real progress (the browser uses XHR). Re-encodes and
 * strips metadata server-side, stores privately under the uploader's prefix,
 * and returns the key. The create action later checks the prefix is yours.
 */
export async function POST(req: Request) {
  const v = await getViewer();
  if (!v || gatePathFor(v)) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = kinds.safeParse(form?.get("kind"));
  if (!(file instanceof File) || !kind.success) return Response.json({ error: "image_missing" }, { status: 400 });
  try {
    await limit(v.user.id, "upload");
    const img = await storeImage(file, kind.data, v.user.id);
    return Response.json(img);
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ error: e.code }, { status: 422 });
    console.error("[upload]", e);
    return Response.json({ error: "unexpected" }, { status: 500 });
  }
}
