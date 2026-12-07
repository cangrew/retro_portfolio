import type { MetadataRoute } from "next";
import { PAGES } from "@/components/shell/site-map";
import { SITE } from "@/data/profile";
import { getAllBlogPosts } from "@/util/blog";
import { getAllProjects } from "@/util/mdx";

/** The four pages, then every project and post (the loaders return published ones only) with its own date. */
export default function sitemap(): MetadataRoute.Sitemap {
  const content = [
    ...getAllProjects().map((p) => ({ ...p, path: `/projects/${p.slug}` })),
    ...getAllBlogPosts().map((p) => ({ ...p, path: `/blog/${p.slug}` })),
  ];
  return [
    ...PAGES.map((p) => ({ url: `${SITE.url}${p.href === "/" ? "" : p.href}`, priority: p.href === "/" ? 1 : 0.8 })),
    ...content.map((c) => ({ url: `${SITE.url}${c.path}`, lastModified: new Date(c.date), priority: 0.6 })),
  ];
}
