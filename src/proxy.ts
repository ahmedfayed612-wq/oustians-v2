import { auth } from "@/lib/auth/server";

/**
 * Session gate for every page. Signed-out visitors go to sign-in.
 * Account status (unfinished profile, suspended) is enforced again on the
 * server in each layout and action: this proxy only proves who you are.
 */
export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/welcome", "/legal", "/manifest.webmanifest", "/offline"],
});

export const config = {
  // /api/cron is called by Vercel with no session and checks itself.
  matcher: ["/((?!api/cron/|_next/static|_next/image|favicon.ico|icons/|fonts/|sw.js|.well-known/|.*\\.(?:png|svg|jpg|webp|ico)$).*)"],
};
