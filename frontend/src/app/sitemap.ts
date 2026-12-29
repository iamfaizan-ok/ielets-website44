import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://ielets-website44.vercel.app").replace(
    /\/+$/,
    ""
  );
  const routes = [
    "",
    "/practice",
    "/reading",
    "/writing",
    "/listening",
    "/speaking",
    "/privacy",
    "/terms",
    "/refund",
    "/cookies",
  ];
  return routes.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1.0 : 0.7,
  }));
}
