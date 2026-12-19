import "server-only";
import { z } from "zod";
import { ActionError } from "./viewer";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; field?: string };

/** Postgres errors raised by our triggers carry a HINT we can show the user. */
function pgCode(e: unknown): string | null {
  let cur: unknown = e;
  for (let i = 0; i < 4 && cur && typeof cur === "object"; i++) {
    const o = cur as { hint?: string; code?: string; constraint?: string; cause?: unknown };
    if (o.hint) return o.hint;
    if (o.code === "23505") return o.constraint ? `duplicate:${o.constraint}` : "duplicate";
    if (o.code === "23514") return o.constraint ? `invalid:${o.constraint}` : "invalid";
    cur = o.cause;
  }
  return null;
}

/**
 * Wraps a server action body: validates input with Zod, maps known failures
 * to stable error codes the UI translates, and never leaks internals.
 */
export async function run<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  body: (data: z.infer<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message || "invalid_input", field: issue?.path.join(".") };
  }
  try {
    return { ok: true, data: await body(parsed.data) };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.code };
    const code = pgCode(e);
    if (code) return { ok: false, error: code };
    // Next.js control flow (redirect/notFound) must propagate.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[action]", e);
    return { ok: false, error: "unexpected" };
  }
}

export function fail(code: string): never {
  throw new ActionError(code);
}
