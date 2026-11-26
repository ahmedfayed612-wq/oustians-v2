import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { Locale } from "./i18n/request";

const hasSupabaseConfig = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Supabase SSR: refresh session if configured
  if (hasSupabaseConfig) {
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            get(name: string) {
              return request.cookies.get(name)?.value;
            },
          },
        }
      );
      await supabase.auth.getSession();
    } catch {
      // Non-fatal: Supabase not yet configured
    }
  }

  // next-intl locale routing
  const pathname = request.nextUrl.pathname;

  // Skip static files and api routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return response;
  }

  // Check if locale is already in the path
  const localeMatch = pathname.match(/^\/(en|ar)(\/|$)/);
  const locale = (localeMatch?.[1] as Locale) || "en";

  // If no locale in path, redirect to default locale
  if (!localeMatch) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname}`;
    return NextResponse.redirect(url);
  }

  // Set locale cookie for next-intl
  response.cookies.set("locale", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}

export const config = {
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
