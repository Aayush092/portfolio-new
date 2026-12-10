import { Icon } from "@/components/Icon";
import { Footer, Nav } from "@/components/site/Chrome";
import { BlockView } from "@/components/site/case/Blocks";
import { Toc } from "@/components/site/case/CaseClient";
import { Media } from "@/components/site/Media";
import { Words } from "@/components/site/Text";
import { groupByHeading } from "@/lib/content/blocks";
import type { MediaDTO, PostDTO } from "@/lib/content/types";
import type { SiteContext } from "@/lib/site/context";
import { initials } from "@/lib/site/render";
import { noteDate } from "./format";

export function NoteArticle({ ctx, post, newer, older, media }: { ctx: SiteContext; post: PostDTO; newer: PostDTO | null; older: PostDTO | null; media: Record<string, MediaDTO> }) {
  const { site, portrait } = ctx;
  const groups = groupByHeading(post.blocks);
  const toc = groups.filter((g) => g.heading).map((g) => ({ id: g.id, label: g.heading as string }));
  const showToc = toc.length >= 3;
  const updated = post.publishedAt && new Date(post.updatedAt).getTime() - new Date(post.publishedAt).getTime() > 7 * 864e5;

  return (
    <>
      <Nav ctx={ctx} onHome={false} />
      <main id="main" className="note">
        <span className="read-progress" aria-hidden="true" />
        <article className="wrap">
          <header className="note-head">
            <nav className="crumbs" aria-label="Breadcrumb">
              <a href="/notes">Writing</a>
              <Icon name="chevronRight" size={14} />
              <span aria-current="page">{post.title}</span>
            </nav>
            <h1 className="display note-title" data-reveal="title">
              <Words text={post.title} />
            </h1>
            <p className="note-meta">
              <time dateTime={post.publishedAt ?? undefined}>{noteDate(post.publishedAt)}</time>
              <span aria-hidden="true">·</span>
              <span>{post.minutes} min read</span>
              {updated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Updated {noteDate(post.updatedAt)}</span>
                </>
              )}
            </p>
            {post.excerpt && <p className="note-excerpt">{post.excerpt}</p>}
            {post.tags.length > 0 && (
              <ul className="tags" aria-label="Tags">
                {post.tags.map((t) => (
                  <li key={t} className="tag">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </header>
          {post.cover && (
            <figure className="note-cover frame" data-reveal="clip">
              <Media media={post.cover} priority sizes="(min-width: 1240px) 1180px, 100vw" />
            </figure>
          )}
          <div className={`note-grid ${showToc ? "has-toc" : ""}`}>
            {showToc && <Toc items={toc} />}
            <div className="note-body">
              {groups.map((g) => (
                <section key={g.id} id={g.heading ? g.id : undefined} className="note-sec">
                  {g.heading && (
                    <h2 className="note-h2" data-reveal="title">
                      <Words text={g.heading} />
                    </h2>
                  )}
                  {g.blocks.map((b) => (
                    <BlockView key={b.id} block={b} media={media} />
                  ))}
                </section>
              ))}
            </div>
          </div>

          <footer className="note-foot">
            <div className="note-author">
              <span className="note-author-pic frame" aria-hidden="true">
                {portrait ? <Media media={portrait} sizes="64px" /> : <span className="display">{initials(site.profile.name)}</span>}
              </span>
              <div>
                <p className="note-author-name">{site.profile.name}</p>
                <p className="note-author-role">{site.profile.role}</p>
              </div>
              <a className="btn btn-ghost btn-sm" href="/#contact">
                Get in touch
              </a>
            </div>
            {(newer || older) && (
              <nav className="note-pager" aria-label="More notes">
                {older ? (
                  <a href={`/notes/${older.slug}`} className="note-pager-link" data-transition-label={older.title}>
                    <small>
                      <Icon name="arrowLeft" size={14} /> Older
                    </small>
                    <span className="display-alt">{older.title}</span>
                  </a>
                ) : (
                  <span />
                )}
                {newer ? (
                  <a href={`/notes/${newer.slug}`} className="note-pager-link is-next" data-transition-label={newer.title}>
                    <small>
                      Newer <Icon name="arrowRight" size={14} />
                    </small>
                    <span className="display-alt">{newer.title}</span>
                  </a>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </footer>
        </article>
      </main>
      <Footer ctx={ctx} />
    </>
  );
}
