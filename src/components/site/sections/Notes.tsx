import { Icon } from "@/components/Icon";
import { SectionHead } from "@/components/site/Chrome";
import { Media } from "@/components/site/Media";
import { noteDate } from "@/components/site/notes/format";
import { Roll } from "@/components/site/Text";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";

/** The latest notes. Renders nothing until at least one note is published. */
export function NotesSection({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const posts = ctx.posts.slice(0, sectionOption<number>(section, "limit"));
  if (!posts.length) return null;
  const all =
    sectionOption<boolean>(section, "showAllLink") && ctx.posts.length > 0 ? (
      <div className="work-all">
        <a className="btn btn-ghost" href="/notes" data-transition-label="Writing">
          <Roll text={sectionOption<string>(section, "allLinkLabel") || "Read all notes"} />
          {ctx.posts.length > posts.length ? <span className="btn-count">{ctx.posts.length}</span> : null}
        </a>
      </div>
    ) : null;

  return (
    <section id={section.anchor || undefined} className={`section notes notes--${section.variant}`}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        {section.variant === "cards" ? (
          <div className="ncards" data-reveal="rows">
            {posts.map((p, i) => (
              <a key={p.id} className="ncard" href={`/notes/${p.slug}`} data-transition-label={p.title} style={{ "--ri": i } as React.CSSProperties}>
                <span className="ncard-media frame">{p.cover ? <Media media={p.cover} sizes="(min-width: 960px) 30vw, 100vw" /> : <span className="ncard-blank" aria-hidden="true" />}</span>
                <span className="ncard-meta">
                  <time dateTime={p.publishedAt ?? undefined}>{noteDate(p.publishedAt)}</time> · {p.minutes} min read
                </span>
                <span className="ncard-title display-alt">{p.title}</span>
                {p.excerpt && <span className="ncard-excerpt">{p.excerpt}</span>}
              </a>
            ))}
          </div>
        ) : (
          <ul className="nlist" data-reveal="rows">
            {posts.map((p, i) => (
              <li key={p.id} style={{ "--ri": i } as React.CSSProperties}>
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
        )}
        {all}
      </div>
    </section>
  );
}
