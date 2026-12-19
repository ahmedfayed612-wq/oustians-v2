import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { gatePathFor, getViewer } from "@/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TICK_MS = 1000;
const MAX_MS = 4 * 60 * 1000; // client reconnects automatically

/**
 * Server-sent events for one signed-in member: unread counts, and which
 * conversations changed (new messages, receipts, edits, deletions).
 * Opening the stream also counts as delivery for messages addressed to you.
 */
export async function GET(req: Request) {
  const v = await getViewer();
  if (!v || gatePathFor(v)) return new Response("unauthorized", { status: 401 });
  const me = v.user.id;
  const enc = new TextEncoder();
  let since = new Date(Date.now() - 60000);
  let lastCounts = "";

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      req.signal.addEventListener("abort", () => (closed = true));
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };
      const started = Date.now();
      send("hello", { at: Date.now() });
      while (!closed && Date.now() - started < MAX_MS) {
        try {
          // Use the database clock so app-server clock skew can't hide changes.
          const [{ now: tickStart }] = await db.execute<{ now: Date }>(sql`select now() as now`).then((r) => r.rows);
          // Delivery receipts: the recipient is online.
          await db
            .update(schema.messageReceipts)
            .set({ deliveredAt: sql`now()` })
            .where(and(eq(schema.messageReceipts.userId, me), isNull(schema.messageReceipts.deliveredAt)));

          const [c] = await db.execute<{ n: number; m: number; g: number }>(sql`
            select
              (select count(*)::int from notifications where user_id = ${me} and read_at is null) as n,
              (select coalesce(sum(unread_count) filter (where muted_at is null), 0)::int from conversation_members where user_id = ${me}) as m,
              (select count(*)::int from presentation_group_members where user_id = ${me} and status = 'invited') as g
          `).then((r) => r.rows);
          const counts = { notifications: c.n, messages: c.m, groupInvites: c.g };
          const key = JSON.stringify(counts);
          if (key !== lastCounts) {
            lastCounts = key;
            send("counts", counts);
          }

          const changed = await db
            .selectDistinct({ id: schema.messages.conversationId })
            .from(schema.messages)
            .innerJoin(
              schema.conversationMembers,
              and(eq(schema.conversationMembers.conversationId, schema.messages.conversationId), eq(schema.conversationMembers.userId, me)),
            )
            .leftJoin(schema.messageReceipts, eq(schema.messageReceipts.messageId, schema.messages.id))
            .where(
              or(
                gt(schema.messages.createdAt, since),
                gt(schema.messages.editedAt, since),
                gt(schema.messages.deletedForAllAt, since),
                gt(schema.messageReceipts.deliveredAt, since),
                gt(schema.messageReceipts.seenAt, since),
                sql`exists (select 1 from message_reactions mr where mr.message_id = ${schema.messages.id} and mr.created_at > ${since})`,
              ),
            );
          if (changed.length) send("conversations", { ids: changed.map((r) => r.id) });
          since = new Date(new Date(tickStart).getTime() - 50);
        } catch (e) {
          console.error("[live]", e);
        }
        await new Promise((r) => setTimeout(r, TICK_MS));
      }
      if (!closed) {
        closed = true;
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
