import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The dev server only trusts "localhost" by default. Opening it at 127.0.0.1
  // blocks its scripts, so the page renders but never becomes interactive.
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: true,
  // `postgres` is a Node-only driver; keep it out of the server bundle.
  serverExternalPackages: ["postgres"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSerwist(nextConfig);
