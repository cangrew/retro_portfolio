import type { Metadata, Viewport } from "next";
import "./globals.css";
import "katex/dist/katex.min.css";
import { jetbrainsMono } from "@/lib/fonts";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import { AppShell } from "@/components/shell/app-shell";
import type { SearchIndex } from "@/components/shell/site-map";
import { getAllProjects } from "@/util/mdx";
import { getAllBlogPosts } from "@/util/blog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HERO, SITE } from "@/data/profile";
import { pageMeta } from "@/util/meta";
import { PALETTES } from "@/design-system/tokens";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  ...pageMeta({ description: SITE.description, path: "/" }),
  authors: [{ name: HERO.name, url: SITE.url }],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

/** The browser's own chrome takes the page background. */
export const viewport: Viewport = { themeColor: PALETTES.dark.canvas, colorScheme: "dark" };

/** What the command palette can jump to: published MDX content only, read at build time. */
function searchIndex(): SearchIndex {
  return {
    projects: getAllProjects()
      .filter((p) => p.published)
      .map((p) => ({ slug: p.slug, title: p.title, description: p.description })),
    posts: getAllBlogPosts()
      .filter((p) => p.published)
      .map((p) => ({ slug: p.slug, title: p.title, date: p.date })),
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // next-themes sets data-theme on <html> before hydration.
    <html lang="en" className={jetbrainsMono.variable} suppressHydrationWarning>
      <body className="bg-canvas font-mono text-fg">
        <ThemeProvider>
          <TooltipProvider>
            <AppShell index={searchIndex()}>{children}</AppShell>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
