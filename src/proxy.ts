import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { NEXT_COOKIE } from "@/lib/next-path";

const SIGN_IN = "/auth/sign-in";

const gate = auth.middleware({
  loginUrl: SIGN_IN,
  publicRoutes: ["/welcome", "/legal", "/manifest.webmanifest", "/offline", "/robots.txt"],
});

const DEV = process.env.NODE_ENV === "development";

/**
 * Tells the browser what this page may load, so text that slips in as code
 * does not run. Only scripts carrying this page view's nonce are trusted, and
 * what they load. Photos come straight from the file storage.
 */
function contentPolicy(nonce: string) {
  const files = process.env.S3_ENDPOINT ? new URL(process.env.S3_ENDPOINT).origin : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // animations write style attributes
    `img-src 'self' data: blob: ${files}`.trim(),
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Next.js reads the nonce from the request and puts it on its own scripts. */
export default async function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentPolicy(nonce);
  req.headers.set("x-nonce", nonce);
  req.headers.set("content-security-policy", policy);
  const res = await signedInOnly(req);
  res.headers.set("content-security-policy", policy);
  return res;
}

/**
 * Session gate for every page. Signed-out visitors see the welcome page, or
 * sign-in when they followed a link to something, which then opens after it.
 * Account status (unfinished profile, suspended) is enforced again on the
 * server in each layout and action: this proxy only proves who you are.
 */
async function signedInOnly(req: NextRequest) {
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
