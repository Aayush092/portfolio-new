import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { Footer, Nav } from "@/components/site/Chrome";
import { JsonLd } from "@/components/site/JsonLd";
import { notesIndexGraph } from "@/lib/seo/structured";
import { noteDate } from "@/components/site/notes/format";
import { Words } from "@/components/site/Text";
import { getSiteContext } from "@/lib/site/context";
import { WorkFilter } from "../work/WorkFilter";

export const revalidate = 3600;

function copy(ctx: Awaited<ReturnType<typeof getSiteContext>>) {
  const s = ctx.site.sections.find((x) => x.type === "notes");
  return { title: s?.title || "Writing", intro: s?.intro || "Short notes on things I've built, broken and learned." };
}

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getSiteContext();
  const { title, intro } = copy(ctx);
  return { title, description: intro, alternates: { canonical: "/notes" } };
}

export default async function NotesIndex() {
  const ctx = await getSiteContext();
  const { posts } = ctx;
  const { title, intro } = copy(ctx);
  const tags = [...new Set(posts.flatMap((p) => p.tags))].slice(0, 14);
  const years = [...new Set(posts.map((p) => (p.publishedAt ? new Date(p.publishedAt).getUTCFullYear() : 0)))];

  return (
    <>
      <JsonLd data={notesIndexGraph(ctx, title, intro)} />
      <Nav ctx={ctx} onHome={false} />
      <main id="main">
        <header className="wrap wp-head">
          <h1 className="display wp-title" data-reveal="title">
            <Words text={title} />
          </h1>
          <p className="wp-intro">{intro}</p>
          <p className="notes-feed">
            <a className="u-link" href="/notes/rss.xml" data-native="">
              <Icon name="rss" size={15} /> Follow with RSS
            </a>
          </p>
          {tags.length > 1 && <WorkFilter groups={tags} noun="note" />}
        </header>
        <div className="wrap notes-page">
          {posts.length === 0 ? (
            <p className="wp-empty">Nothing here yet. The first note is on its way.</p>
          ) : (
            years.map((y) => (
              <section key={y} className="notes-year" aria-labelledby={`y-${y}`}>
                <h2 id={`y-${y}`} className="notes-year-label display-alt">
                  {y || "Undated"}
                </h2>
                <ul className="nlist" data-reveal="rows">
                  {posts
                    .filter((p) => (p.publishedAt ? new Date(p.publishedAt).getUTCFullYear() : 0) === y)
                    .map((p, i) => (
                      <li key={p.id} className="wp-item" data-tags={p.tags.join("|")} style={{ "--ri": i } as React.CSSProperties}>
                        <a className="nrow" href={`/notes/${p.slug}`} data-transition-label={p.title}>
                          <time className="nrow-date" dateTime={p.publishedAt ?? undefined}>
                            {noteDate(p.publishedAt)}
                          </time>
                          <span className="nrow-main">
                            <span className="nrow-title display-alt">{p.title}</span>
                            {p.excerpt && <span className="nrow-excerpt">{p.excerpt}</span>}
                          </span>
                          <span className="nrow-meta">
                            {p.minutes} min <Icon name="arrowRight" size={16} />
                          </span>
                        </a>
                      </li>
                    ))}
                </ul>
              </section>
            ))
          )}
          <p className="wp-empty" hidden>
            No notes match that tag.
          </p>
        </div>
      </main>
      <Footer ctx={ctx} />
    </>
  );
}
