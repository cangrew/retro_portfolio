import type { MetadataRoute } from "next";
import { SITE } from "@/data/profile";

export default function robots(): MetadataRoute.Robots {
  return {
    // /design is the unlisted design-system reference.
    rules: { userAgent: "*", allow: "/", disallow: "/design" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
