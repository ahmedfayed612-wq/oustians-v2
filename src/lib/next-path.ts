/** Remembers the link a signed-out visitor followed, through sign-up and profile setup. */
export const NEXT_COOKIE = "oust_next";

/** Only paths inside this site. `//host` and `/\host` would leave it. */
export function safeNext(next: string | null | undefined): string | null {
  return next && next.length <= 500 && /^\/(?![/\\])/.test(next) && !/[\u0000-\u001f\\]/.test(next) ? next : null;
}
