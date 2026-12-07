import type { MetadataRoute } from "next";
import { SITE } from "@/data/profile";

export default function robots(): MetadataRoute.Robots {
  return {
    // /design stays crawlable so its own noindex tag can be read.
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
