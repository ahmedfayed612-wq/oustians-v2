import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Every screen is personalised behind sign-in, so Cache Components brings
  // little here and complicates cookie-based locale and session reads.
  // Revisit for public pages (see docs/decisions.md, DEC-004).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: { remotePatterns: [] },
  poweredByHeader: false,
};

export default withNextIntl(nextConfig);
