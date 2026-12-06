import { describe, expect, it } from "vitest";
import sitemap, { lastModified } from "../sitemap";
import robots from "../robots";
import { SITE } from "@/data/profile";
import { getAllBlogPosts } from "@/util/blog";
import { pageMeta } from "@/util/meta";
import { getAllProjects } from "@/util/mdx";

const urls = sitemap().map((e) => e.url);

describe("sitemap", () => {
  it("lists the four pages on the canonical host", () => {
    expect(urls.slice(0, 4)).toEqual([SITE.url, `${SITE.url}/projects`, `${SITE.url}/blog`, `${SITE.url}/contact`]);
    expect(urls.every((u) => u.startsWith(SITE.url))).toBe(true);
  });

  it("lists every published project and post, and nothing unpublished", () => {
    for (const p of getAllProjects()) expect(urls).toContain(`${SITE.url}/projects/${p.slug}`);
    for (const p of getAllBlogPosts()) expect(urls).toContain(`${SITE.url}/blog/${p.slug}`);
    expect(urls).toHaveLength(4 + getAllProjects().length + getAllBlogPosts().length);
    // content/projects/portfolio.mdx is a draft.
    expect(urls).not.toContain(`${SITE.url}/projects/portfolio`);
  });

  it("leaves out a date that is missing or malformed", () => {
    expect(lastModified("2025-04-01")?.toISOString()).toBe("2025-04-01T00:00:00.000Z");
    expect(lastModified("")).toBeUndefined();
    expect(lastModified("soon")).toBeUndefined();
  });

  it("is named in robots.txt", () => {
    expect(robots().sitemap).toBe(`${SITE.url}/sitemap.xml`);
  });
});

describe("pageMeta", () => {
  it("gives every page its own share title, canonical path and the share picture", () => {
    const meta = pageMeta({ title: "Projects", description: "d", path: "/projects" });
    expect(meta.alternates?.canonical).toBe("/projects");
    expect(meta.openGraph).toMatchObject({ title: `Projects | ${SITE.name}`, url: "/projects", type: "website", images: [{ url: "/og.png" }] });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", images: [{ url: "/og.png" }] });
  });

  it("marks posts as articles and leaves the homepage title to the layout", () => {
    expect(pageMeta({ title: "Post", description: "d", path: "/blog/p", article: { date: "2025-04-01" } }).openGraph).toMatchObject({ type: "article", publishedTime: "2025-04-01" });
    const home = pageMeta({ description: "d", path: "/" });
    expect(home.title).toBeUndefined();
    expect(home.openGraph?.title).toBe(SITE.title);
  });
});
