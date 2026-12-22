import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The dev server would print server action arguments, such as passwords and
  // the bot token.
  logging: { serverFunctions: false },
  // Dashboard-first app: there is no landing page yet.
  async redirects() {
    return [{ source: "/", destination: "/dashboard", permanent: false }]
  },
}

export default nextConfig
