import type { MetadataRoute } from "next";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://paperlylabs.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const uniquePaths = Array.from(new Set(["/", ...PDF_TOOLS.map((t) => t.href)]));
  const now = new Date();

  return uniquePaths.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1.0 : 0.85,
  }));
}
