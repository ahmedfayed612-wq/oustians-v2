import { clearOldLimits, deleteAccount, dueDeletions } from "@/server/deletion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Runs once a day (vercel.json). Safe for anyone to call: it takes no input and
 * only does work that is already due. Set CRON_SECRET in Vercel to close it.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("unauthorized", { status: 401 });
  await clearOldLimits();
  let failed = 0;
  for (const id of await dueDeletions(100)) {
    try {
      await deleteAccount(id, { requireDue: true, reason: "requested by the account owner" });
    } catch (e) {
      failed++;
      console.error("[deletion]", id, e);
    }
  }
  return Response.json({ ok: failed === 0 }, { status: failed ? 500 : 200 });
}
