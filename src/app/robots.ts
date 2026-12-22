import type { MetadataRoute } from "next";

/** Everything else needs an account, so there is nothing there for search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/$", "/welcome", "/auth/", "/_next/", "/icons/", "/og.png"], disallow: "/" } };
}
