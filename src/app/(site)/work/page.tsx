import type { Metadata } from "next";
import { Footer, Nav } from "@/components/site/Chrome";
import { JsonLd } from "@/components/site/JsonLd";
import { workIndexGraph } from "@/lib/seo/structured";
import { Media } from "@/components/site/Media";
import { getSiteContext } from "@/lib/site/context";
import { Words } from "@/components/site/Text";
import { isHex, readableOn } from "@/lib/color";
import { projectAttrs } from "@/lib/site/render";
import { WorkFilter } from "./WorkFilter";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getSiteContext();
  return { title: site.seo.workTitle || site.workPage.title, description: site.seo.workDescription || site.workPage.intro, alternates: { canonical: "/work" } };
}

export default async function WorkPage() {
  const ctx = await getSiteContext();
  const { site, projects } = ctx;
  const wp = site.workPage;
  // Groups are the project tags, in the order the projects come. Every technology is in the picker beside them.
  const groups = [...new Set(projects.flatMap((p) => p.tags))].slice(0, 8);
  const techs = [...new Set(projects.flatMap((p) => p.stack))].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <JsonLd data={workIndexGraph(ctx)} />
      <Nav ctx={ctx} onHome={false} />
      <main id="main">
        <header className="wrap wp-head">
          <h1 className="display wp-title" data-reveal="title">
            <Words text={wp.title} />
          </h1>
          {wp.intro && <p className="wp-intro">{wp.intro}</p>}
          {wp.showFilters && <WorkFilter groups={groups} techs={techs} />}
        </header>
        <div className="wrap">
          {wp.variant === "index" ? (
            <ul className="windex-rows wp-list" data-reveal="rows">
              {projects.map((p, i) => (
                <li key={p.id} className="windex-row wp-item" data-tags={[...p.tags, ...p.stack].join("|")} style={{ "--ri": i, "--row": p.color, "--row-fg": isHex(p.color) ? readableOn(p.color) : undefined } as React.CSSProperties}>
                  <a className="windex-link" href={`/work/${p.slug}`} data-transition-color={p.color} data-transition-label={p.title} data-cursor-label="View case study">
                    <span className="windex-sweep" aria-hidden="true" />
                    <span className="windex-mark" aria-hidden="true" style={{ background: p.color }} />
                    <span className="windex-name display-alt">{p.title}</span>
                    <span className="windex-year">{p.year ?? ""}</span>
                    <span className="windex-desc">{p.summary}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="wp-grid" data-reveal="rows">
              {projects.map((p, i) => (
                <a
                  key={p.id}
                  className="wp-card"
                  href={`/work/${p.slug}`}
                  data-tags={[...p.tags, ...p.stack].join("|")}
                  data-transition-color={p.color}
                  data-transition-label={p.title}
                  data-tilt=""
                  data-cursor-label="View case study"
                  style={{ "--ri": i % 2 } as React.CSSProperties}
                >
                  <span className="wp-card-media field" {...projectAttrs(p.color)}>
                    <span className="frame">
                      <Media media={p.cover} priority={i < 2} sizes="(min-width: 960px) 45vw, 100vw" />
                    </span>
                  </span>
                  <span className="wp-card-row">
                    <span className="display wp-card-name">{p.title}</span>
                    <span className="wp-card-year">{p.year}</span>
                  </span>
                  <span className="wp-card-sum" style={{ display: "block" }}>
                    {p.summary}
                  </span>
                </a>
              ))}
            </div>
          )}
          <p className="wp-empty" hidden={projects.length > 0}>
            No projects match that filter.
          </p>
        </div>
      </main>
      <Footer ctx={ctx} />
    </>
  );
}
