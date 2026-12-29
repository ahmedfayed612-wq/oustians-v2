import { live } from "@/server/live";
import { gatePathFor, getViewer } from "@/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PING_MS = 25_000;
/** The browser reconnects by itself. Spread out, so people who arrived together don't all return together. */
const lifetime = () => (200 + Math.random() * 60) * 1000;

/**
 * Server-sent events for one signed-in member: unread counts, and which
 * conversations changed (new messages, receipts, edits, reactions, deletions).
 * Having the stream open also counts as delivery for messages addressed to you.
 */
export async function GET(req: Request) {
  const v = await getViewer();
  if (!v || gatePathFor(v)) return new Response("unauthorized", { status: 401 });
  const me = v.user.id;
  const enc = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const write = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(text));
        } catch {
          stop();
        }
      };
      const leave = live.join(me, (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      // Something on the wire, so proxies in between don't close a quiet connection.
      const ping = setInterval(() => write(": ping\n\n"), PING_MS);
      const end = setTimeout(() => stop(), lifetime());
      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        clearTimeout(end);
        leave();
        try {
          controller.close();
        } catch {} // already closed by the browser
      };
      write(`event: hello\ndata: ${JSON.stringify({ at: Date.now() })}\n\n`);
      if (req.signal.aborted) stop();
      else req.signal.addEventListener("abort", () => stop());
    },
    cancel: () => stop(),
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
