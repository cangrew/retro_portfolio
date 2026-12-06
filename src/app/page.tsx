import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { getAllProjects } from "@/util/mdx";
import { getAllBlogPosts } from "@/util/blog";
import { getAllPublications } from "@/util/publications";
import { Section } from "@/components/ui/section";
import { KeyValue } from "@/components/ui/key-value";
import { Kbd } from "@/components/ui/kbd";
import { RowList } from "@/components/ui/row-list";
import { rowClass, rowMuted, rowSubtle } from "@/components/ui/row-styles";
import { Category } from "@/components/content/category";
import { SealedField } from "@/components/content/sealed-field";
import { SocialLinks } from "@/components/content/social-links";
import { EDUCATION, EXPERIENCE, HERO, LINKS, SITE, SKILLS, type Entry } from "@/data/profile";
import portrait from "@/public/profile1.jpg";

const OWNER = "Andres Delgado";

/** Who the site is about, for search engines (schema.org Person). */
const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: HERO.name,
  url: SITE.url,
  image: `${SITE.url}/og.png`,
  jobTitle: HERO.role,
  affiliation: { "@type": "CollegeOrUniversity", name: HERO.org },
  sameAs: LINKS.filter((l) => l.kind === "github" || l.kind === "linkedin").map((l) => l.href),
};

const byDate = <T extends { date: string }>(a: T, b: T) => new Date(b.date).getTime() - new Date(a.date).getTime();

function Entries({ entries }: { entries: Entry[] }) {
  return (
    <ul className="space-y-4">
      {entries.map((e) => (
        <li key={e.title + e.date}>
          <p className="font-medium text-fg">{e.title}</p>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
            <span className="text-fg-muted">{e.where}</span>
            <span className="text-fg-subtle">{e.date}</span>
          </div>
          <ul className="mt-1 list-['-_'] space-y-0.5 pl-5 text-sm text-fg-muted marker:text-fg-subtle">
            {e.bullets.map((b) => (
              <li key={b} className="pl-1">
                {b}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/**
 * The first screen: who Andres is, where, what he does and how much
 * experience he has, with the links to reach him. Everything else on the
 * page expands on one of these lines. Its blocks enter once, in reading order.
 */
function Hero() {
  return (
    <header data-enter className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start">
        <Image
          src={portrait}
          alt="Portrait of Andres Delgado"
          width={128}
          height={128}
          priority
          sizes="128px"
          className="size-24 shrink-0 animate-enter border border-line-strong object-cover sm:size-32"
        />
        <div className="min-w-0 space-y-4">
          <div className="animate-enter space-y-2">
            <h1 className="text-3xl font-bold text-fg sm:text-4xl">{HERO.name}</h1>
            <p className="text-lg text-accent">
              {HERO.role}
              <span className="text-fg-muted"> at {HERO.org}</span>
            </p>
            <p className="flex items-center gap-1.5 text-sm text-fg-muted">
              <MapPin aria-hidden className="size-4 shrink-0 text-fg-subtle" />
              <span>
                <span className="sr-only">Location: </span>
                {HERO.location}
              </span>
            </p>
          </div>
          <p className="max-w-prose animate-enter leading-relaxed text-fg-muted [--enter-step:1]">{HERO.summary}</p>
          <SocialLinks primary="email" className="animate-enter [--enter-step:2]" />
        </div>
      </div>

      <Section title="at a glance" className="animate-enter self-center [--enter-step:3]">
        <KeyValue items={HERO.highlights} className="gap-y-2" />
      </Section>
    </header>
  );
}

/**
 * The whole site in one page, like an extended resume: who Andres is, what
 * the research is about, the main projects, work history and the latest posts.
 * Projects and Blog have their own pages for the full lists.
 */
export default function HomePage() {
  const allProjects = getAllProjects().filter((p) => p.published).sort(byDate);
  const allPosts = getAllBlogPosts().filter((p) => p.published).sort(byDate);
  const publications = getAllPublications();
  const projects = allProjects.slice(0, 6);
  const posts = allPosts.slice(0, 3);

  return (
    <main>
      <Analytics />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />

      <Hero />
      {/* The rule between the introduction and the resume is the page's one effect. */}
      <SealedField className="mt-8" />

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-12">

          <Section id="experience" title="experience" className="scroll-mt-28">
            <Entries entries={EXPERIENCE} />
          </Section>

          <Section id="research" title="research" meta={`${publications.length} publication${publications.length === 1 ? "" : "s"}`} className="scroll-mt-28">
            <ol className="space-y-4">
              {publications.map((pub) => (
                <li key={pub.title} className="space-y-0.5">
                  <p className="font-medium">
                    {pub.url ? (
                      <a href={pub.url} target="_blank" rel="noopener noreferrer">
                        {pub.title}
                      </a>
                    ) : (
                      pub.title
                    )}
                  </p>
                  <p className="text-sm text-fg-muted">
                    {pub.authors.map((a, i) => (
                      <span key={a}>
                        {i > 0 && ", "}
                        {a === OWNER ? <strong className="font-semibold text-fg">{a}</strong> : a}
                      </span>
                    ))}
                  </p>
                  <p className="text-sm text-fg-subtle">
                    {pub.venue} · {pub.year}
                  </p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="projects" title="projects" meta={`${projects.length} of ${allProjects.length}`} className="scroll-mt-28">
            <RowList>
              {projects.map((p) => (
                <li key={p.slug}>
                  <Link href={`/projects/${p.slug}`} className={`${rowClass} grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_6.5rem]`}>
                    <span className="truncate font-medium">{p.title}</span>
                    <span className={`truncate text-xs sm:text-sm ${rowMuted}`}>{p.description}</span>
                    <Category category={p.category} className="hidden text-right text-xs group-focus-visible:text-accent-fg sm:block" />
                  </Link>
                </li>
              ))}
            </RowList>
            <p className="mt-3 text-xs text-fg-subtle">
              <Link href="/projects">all projects</Link> <Kbd>2</Kbd>
            </p>
          </Section>


          {posts.length > 0 && (
            <Section id="writing" title="writing" meta={`${posts.length} of ${allPosts.length}`} className="scroll-mt-28">
              <RowList>
                {posts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/blog/${p.slug}`} className={`${rowClass} grid grid-cols-[6.5rem_minmax(0,1fr)]`}>
                      <span className={rowSubtle}>{p.date.slice(0, 10)}</span>
                      <span className="truncate">{p.title}</span>
                    </Link>
                  </li>
                ))}
              </RowList>
              <p className="mt-3 text-xs text-fg-subtle">
                <Link href="/blog">all posts</Link> <Kbd>3</Kbd>
              </p>
            </Section>
          )}

          {/* The hero covers the work; this is the rest of the person. */}
          <Section id="about" title="outside the lab" className="scroll-mt-28">
            <p className="max-w-prose leading-relaxed text-fg-muted">
              I came to the PhD straight from my bachelor&apos;s. Outside research I play classical and electric guitar
              (metal and hardcore, mostly), read a lot of science fiction, and keep up with philosophy and religion.
              I&apos;m an alumnus of Phi Mu Alpha Sinfonia, Mu Eta chapter, where I served as chapter president.
            </p>
          </Section>
        </div>

        <aside className="min-w-0 space-y-12">
          <Section id="education" title="education" className="scroll-mt-28">
            <Entries entries={EDUCATION} />
          </Section>
          <Section id="skills" title="skills" className="scroll-mt-28">
            <KeyValue items={SKILLS} />
          </Section>
        </aside>
      </div>
    </main>
  );
}
