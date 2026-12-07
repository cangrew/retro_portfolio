import type { Metadata } from "next";
import { HERO, SITE } from "@/data/profile";

/** The share picture (public/og.png): the name over the Sealed Field. */
const IMAGE = { url: "/og.png", width: 1200, height: 630, alt: `${HERO.name}, ${HERO.role} at the ${HERO.org}` };

interface PageMeta {
  /** Omit on the homepage, which uses the site title. */
  title?: string;
  description: string;
  /** Path from the site root, e.g. "/blog/my-post". */
  path: string;
  /** Set on posts: marks the page as an article. */
  article?: { date: string; tags?: string[] };
}

/**
 * Title, description, canonical URL and share tags for one page. A page that
 * sets `openGraph` replaces the layout's whole object, so every page builds
 * the full set here.
 */
export function pageMeta({ title, description, path, article }: PageMeta): Metadata {
  const shared = { title: title ? `${title} | ${SITE.name}` : SITE.title, description, images: [IMAGE] };
  const og = { ...shared, url: path, siteName: SITE.name, locale: "en_US" };
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: article ? { ...og, type: "article", publishedTime: article.date, tags: article.tags } : { ...og, type: "website" },
    twitter: { ...shared, card: "summary_large_image" },
  };
}
