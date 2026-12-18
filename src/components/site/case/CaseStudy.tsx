import { Icon } from "@/components/Icon";
import { Footer, Nav } from "@/components/site/Chrome";
import { FitLine } from "@/components/site/FitLine";
import { Media } from "@/components/site/Media";
import { Window } from "@/components/site/sections/Work";
import { groupByHeading } from "@/lib/content/blocks";
import type { MediaDTO, ProjectDTO } from "@/lib/content/types";
import type { SiteContext } from "@/lib/site/context";
import { Roll, Words } from "@/components/site/Text";
import { prettyUrl, projectAttrs } from "@/lib/site/render";
import { BlockView } from "./Blocks";
import { Toc } from "./CaseClient";

function Meta({ project, panel = false }: { project: ProjectDTO; panel?: boolean }) {
  const rows = [
    ["Role", project.role],
    ["Client", project.client],
    ["Timeline", project.timeline || (project.year ? String(project.year) : "")],
    ["Team", project.team],
    ["Stack", project.stack.join(", ")],
  ].filter(([, v]) => v);
  if (!rows.length) return null;
  return (
    <dl className={panel ? "cs-meta-panel" : "cs-meta"}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Links({ project }: { project: ProjectDTO }) {
  if (!project.liveUrl && !project.repoUrl) return null;
  return (
    <div className="cs-links">
      {project.liveUrl && (
        <a className="btn btn-ghost btn-sm" href={project.liveUrl} target="_blank" rel="noopener noreferrer" data-tip={prettyUrl(project.liveUrl)} data-tip-note="Opens in a new tab">
          <Roll text="Visit the site" /> <Icon name="arrowUpRight" size={16} />
        </a>
      )}
      {project.repoUrl && (
        <a className="btn btn-ghost btn-sm" href={project.repoUrl} target="_blank" rel="noopener noreferrer" data-tip={prettyUrl(project.repoUrl)} data-tip-note="Opens in a new tab">
          <Roll text="Source code" /> <Icon name="arrowUpRight" size={16} />
        </a>
      )}
    </div>
  );
}

function Content({ project, media }: { project: ProjectDTO; media: Record<string, MediaDTO> }) {
  const groups = groupByHeading(project.blocks);
  return (
    <>
      {groups.map((g) => (
        <section key={g.id} id={g.heading ? g.id : undefined} className="cs-sec">
          {g.heading && (
            <h2 className="cs-h2" data-reveal="title">
              <Words text={g.heading} />
            </h2>
          )}
          {g.blocks.map((b) => (
            <BlockView key={b.id} block={b} media={media} />
          ))}
        </section>
      ))}
    </>
  );
}

export function CaseStudy({ ctx, project, next, media }: { ctx: SiteContext; project: ProjectDTO; next: ProjectDTO | null; media: Record<string, MediaDTO> }) {
  const cfg = ctx.site.caseStudy;
  const summary = project.intro || project.summary;

  if (cfg.variant === "docs") {
    const toc = groupByHeading(project.blocks)
      .filter((g) => g.heading)
      .map((g) => ({ id: g.id, label: g.heading as string }));
    return (
      <>
        <Nav ctx={ctx} onHome={false} />
        <main id="main" className="cs cs--docs">
          <span className="read-progress" aria-hidden="true" />
          <div className="wrap">
            <header className="cs-head">
              <nav className="crumbs" aria-label="Breadcrumb">
                <a href="/work">Work</a>
                <Icon name="chevronRight" size={14} />
                <span aria-current="page">{project.title}</span>
              </nav>
              <h1 className="display cs-docs-title">{project.title}</h1>
              {summary && <p className="cs-summary">{summary}</p>}
              <Links project={project} />
              {cfg.showMeta && <Meta project={project} panel />}
              {project.cover && (
                <div className="cs-cover-win">
                  <Window project={project} priority sizes="(min-width: 1240px) 1180px, 100vw" />
                </div>
              )}
            </header>
            <div className="cs-docgrid" style={cfg.showToc && toc.length ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
              {cfg.showToc && toc.length > 0 && <Toc items={toc} />}
              <div className="cs-article">
                <Content project={project} media={media} />
              </div>
            </div>
            {cfg.showNext && next && (
              <a className="cs-next-card" href={`/work/${next.slug}`} data-transition-color={next.color} data-transition-label={next.title} data-tilt="" data-cursor-label="Next project">
                <span>
                  <small>Next project</small>
                  <strong>{next.title}</strong>
                  <span className="sum">{next.summary}</span>
                </span>
                <Window project={next} sizes="420px" />
              </a>
            )}
          </div>
        </main>
        <Footer ctx={ctx} />
      </>
    );
  }

  if (cfg.variant === "poster") {
    const tone = projectAttrs(project.color);
    return (
      <>
        <Nav ctx={ctx} onHome={false} tone={tone} />
        <main id="main" className="cs cs--poster">
          <span className="read-progress" aria-hidden="true" />
          <header className="cs-poster-head field" {...tone}>
            <div className="wrap cs-head">
              <a className="cs-back" href="/#work">
                <Icon name="arrowLeft" size={16} /> All work
              </a>
              <FitLine ctx={ctx} as="h1" text={project.title} className="display cs-title" max={460} />
              <div className="cs-headgrid">
                <div className="cs-lead">
                  {summary && <p className="cs-summary">{summary}</p>}
                  <Links project={project} />
                </div>
                {cfg.showMeta && <Meta project={project} />}
              </div>
            </div>
          </header>
          <div className="wrap">
            {project.cover && (
              <figure className="cs-cover cs-cover--lift frame">
                <Media media={project.cover} priority sizes="100vw" />
              </figure>
            )}
            <div className="cs-content">
              <Content project={project} media={media} />
            </div>
          </div>
          {cfg.showNext && next && (
            <a className="cs-next-band field" href={`/work/${next.slug}`} {...projectAttrs(next.color)} data-transition-color={next.color} data-transition-label={next.title} data-cursor-label="Next project">
              <span className="wrap" style={{ display: "block" }}>
                <small>Next project</small>
                <FitLine ctx={ctx} text={next.title} className="display" max={520} />
              </span>
            </a>
          )}
        </main>
        <Footer ctx={ctx} quiet={cfg.showNext && !!next} tone={next && cfg.showNext ? projectAttrs(next.color) : undefined} />
      </>
    );
  }

  return (
    <>
      <Nav ctx={ctx} onHome={false} />
      <main id="main" className="cs cs--editorial">
        <span className="read-progress" aria-hidden="true" />
        <div className="wrap">
          <header className="cs-head">
            <a className="cs-back" href="/#work">
              <Icon name="arrowLeft" size={16} /> All work
            </a>
            <FitLine ctx={ctx} as="h1" text={project.title} className="display cs-title" max={240} />
            <div className="cs-headgrid">
              <div className="cs-lead">
                {summary && <p className="cs-summary">{summary}</p>}
                <Links project={project} />
              </div>
              {cfg.showMeta && <Meta project={project} />}
            </div>
          </header>
          {project.cover && (
            <figure className="cs-cover frame" data-reveal="clip">
              <Media media={project.cover} priority sizes="100vw" />
            </figure>
          )}
          <div className="cs-content">
            <Content project={project} media={media} />
          </div>
          {cfg.showNext && next && (
            <a className="cs-next" href={`/work/${next.slug}`} data-transition-color={next.color} data-transition-label={next.title} data-cursor-label="Next project">
              <small>Next project</small>
              <FitLine ctx={ctx} text={next.title} className="display" max={200} />
            </a>
          )}
        </div>
      </main>
      <Footer ctx={ctx} quiet={cfg.showNext && !!next} />
    </>
  );
}
