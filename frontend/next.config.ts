import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.0.104"],
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    const apiTarget = (
      process.env.NEXT_PUBLIC_API_BASE_URL || "https://ielets-website44.onrender.com/api"
    )
      .trim()
      .replace(/\/+$/, "");
    const destinationBase =
      apiTarget.startsWith("https://")
        ? apiTarget
        : "https://ielets-website44.onrender.com/api";
    return [
      {
        source: "/backend-api/:path*",
        destination: `${destinationBase}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
    ];
  },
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
