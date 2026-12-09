import type { NextConfig } from "next";

/** The only certification before the site supported several. Its old URLs still work. */
const LEGACY_CERT = "claude-associate-foundations";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Query strings (?id=, ?chapter=, ?retry=) are passed through to the destination.
  async redirects() {
    return ["exam", "exam/session", "practice", "progress", "results"].map((path) => ({
      source: `/${path}`,
      destination: `/${LEGACY_CERT}/${path}`,
      permanent: true,
    }));
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
