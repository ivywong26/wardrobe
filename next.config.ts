import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // data/palettes.csv is imported as a string (lib/profile-data.ts).
      "*.csv": { type: "text" },
    },
  },
};

export default nextConfig;
