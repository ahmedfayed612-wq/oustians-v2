import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { NEXT_COOKIE } from "@/lib/next-path";

const SIGN_IN = "/auth/sign-in";

const gate = auth.middleware({
  loginUrl: SIGN_IN,
  publicRoutes: ["/welcome", "/legal", "/manifest.webmanifest", "/offline", "/robots.txt"],
});

/**
 * Session gate for every page. Signed-out visitors see the welcome page, or
 * sign-in when they followed a link to something, which then opens after it.
 * Account status (unfinished profile, suspended) is enforced again on the
 * server in each layout and action: this proxy only proves who you are.
 */
export default async function proxy(req: NextRequest) {
  const res = await gate(req);
  const to = res.headers.get("location");
  if (!to || new URL(to, req.url).pathname !== SIGN_IN || req.method !== "GET") return res;
  const { pathname, search } = req.nextUrl;
  const url = new URL(pathname === "/" ? "/welcome" : SIGN_IN, req.url);
  const next = pathname !== "/" && !pathname.startsWith("/api/") ? pathname + search : null;
  if (next) url.searchParams.set("next", next);
  const headers = new Headers(res.headers); // keeps any cookies the gate cleared
  headers.set("location", url.toString());
  const out = new NextResponse(null, { status: res.status, headers });
  if (next && req.headers.get("accept")?.includes("text/html"))
    out.cookies.set(NEXT_COOKIE, next, { httpOnly: true, secure: url.protocol === "https:", sameSite: "lax", path: "/", maxAge: 3600 });
  return out;
}

export const config = {
  // /api/cron is called by Vercel with no session and checks itself.
  matcher: ["/((?!api/cron/|_next/static|_next/image|favicon.ico|icons/|fonts/|sw.js|.well-known/|.*\\.(?:png|svg|jpg|webp|ico)$).*)"],
};
