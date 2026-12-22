import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Only for Docker: `next start` doesn't support it.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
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
  // Keeps passwords and the bot token out of the dev server logs.
  logging: { serverFunctions: false },
  async redirects() {
    return [{ source: "/", destination: "/dashboard", permanent: false }]
  },
}

export default nextConfig
