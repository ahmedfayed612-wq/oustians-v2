import { auth } from "@/lib/auth/server";
import { addressKey, overLimit } from "@/server/limit";

const h = auth.handler();
export const { GET, PUT, DELETE, PATCH } = h;

/** Our own forms use server actions, so this only slows down scripts. */
export async function POST(...args: Parameters<typeof h.POST>) {
  if (await overLimit(await addressKey(), "authApiAddress")) return Response.json({ code: "rate_limited" }, { status: 429 });
  return h.POST(...args);
}
