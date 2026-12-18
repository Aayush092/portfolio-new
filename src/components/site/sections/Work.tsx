import { SectionHead } from "@/components/site/Chrome";
import { FitWords } from "@/components/site/FitWords";
import { Media } from "@/components/site/Media";
import type { ProjectDTO } from "@/lib/content/types";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { Roll } from "@/components/site/Text";
import { projectAttrs } from "@/lib/site/render";
import { WorkIndex } from "./WorkIndex";

function pick(ctx: SiteContext, section: Section) {
  const limit = sectionOption<number>(section, "limit");
  const onlyFeatured = sectionOption<boolean>(section, "onlyFeatured");
  const list = onlyFeatured ? ctx.projects.filter((p) => p.featured) : ctx.projects;
  return (list.length ? list : ctx.projects).slice(0, limit);
}

function AllLink({ section, total, shown }: { section: Section; total: number; shown: number }) {
  if (!sectionOption<boolean>(section, "showAllLink") || total <= 0) return null;
  return (
    <div className="wrap work-all">
      <a className="btn btn-ghost" href="/work" data-transition-label="Work">
        <Roll text={sectionOption<string>(section, "allLinkLabel") || "See all work"} />
        {total > shown ? <span className="btn-count">{total}</span> : null}
      </a>
    </div>
  );
}

export function Window({ project, priority = false, sizes }: { project: ProjectDTO; priority?: boolean; sizes?: string }) {
  return (
    <span className="window">
      <span className="window-bar" aria-hidden="true">
        <span className="window-dot" style={{ background: project.color }} />
        {project.title}
      </span>
      <span className="window-body">
        <Media media={project.cover} priority={priority} sizes={sizes} alt={project.cover?.alt || `${project.title} screenshot`} />
      </span>
    </span>
  );
}

/** `lead` marks the first section on the page: only then is its first picture fetched ahead of the rest. */
export function Work({ section, ctx, lead = false }: { section: Section; ctx: SiteContext; lead?: boolean }) {
  const projects = pick(ctx, section);
  const head = <SectionHead title={section.title} intro={section.intro} />;
  const all = <AllLink section={section} total={ctx.projects.length} shown={projects.length} />;

  if (!projects.length) {
    return (
      <section id={section.anchor || undefined} className="section work">
        <div className="wrap">
          {head}
          <p className="empty-note">Projects you publish in the admin appear here.</p>
        </div>
      </section>
    );
  }

  if (section.variant === "index") {
    return (
      <section id={section.anchor || undefined} className="section work work--index">
        <div className="wrap">
          {head}
          <WorkIndex projects={projects} covers={projects.map((p, i) => <Media key={p.id} media={p.cover} priority={lead && i === 0} sizes="(min-width: 960px) 40vw, 100vw" />)} />
        </div>
        {all}
      </section>
    );
  }

  if (section.variant === "windows") {
    const [first, ...rest] = projects;
    return (
      <section id={section.anchor || undefined} className="section work work--windows">
        <div className="wrap">
          {head}
          <a className="wcard wcard--feature" href={`/work/${first.slug}`} data-transition-color={first.color} data-transition-label={first.title} data-tilt="" data-cursor-label="View case study" data-reveal="up">
            <Window project={first} priority={lead} sizes="(min-width: 960px) 60vw, 100vw" />
            <span className="wcard-text">
              <span className="wcard-meta">
                {first.year} {first.client ? <span>{first.client}</span> : null}
              </span>
              <span className="wcard-name display">{first.title}</span>
              <span className="wcard-desc">{first.summary}</span>
              <span className="tags">
                {first.stack.slice(0, 5).map((s) => (
                  <span key={s} className="tag">
                    {s}
                  </span>
                ))}
              </span>
              <span className="u-link wcard-more">Read the case study</span>
            </span>
          </a>
          {rest.length > 0 && (
            <div className="wgrid" data-reveal="rows">
              {rest.map((p, i) => (
                <a key={p.id} className="wcard" href={`/work/${p.slug}`} data-transition-color={p.color} data-transition-label={p.title} data-tilt="" data-cursor-label="View case study" style={{ "--ri": i } as React.CSSProperties}>
                  <Window project={p} sizes="(min-width: 960px) 30vw, 100vw" />
                  <span className="wcard-row">
                    <span className="wcard-name-sm display">{p.title}</span>
                    <span className="wcard-year">{p.year}</span>
                  </span>
                  <span className="wcard-desc-sm">{p.summary}</span>
                </a>
              ))}
            </div>
          )}
        </div>
        {all}
      </section>
    );
  }

  return (
    <section id={section.anchor || undefined} className="work work--panels" aria-label={section.title || "Selected work"}>
      {(section.title || section.intro) && (
        <div className="section-tight">
          <div className="wrap">{head}</div>
        </div>
      )}
      <div className="panels">
        {projects.map((p, i) => (
          <article key={p.id} className="panel field" {...projectAttrs(p.color, { zIndex: i + 1 })}>
            <div className="wrap panel-in">
              <div className="panel-text">
                <p className="panel-meta">
                  {p.year && <span>{p.year}</span>}
                  {p.client && <span>{p.client}</span>}
                </p>
                <FitWords text={p.title} className="display panel-name" reveal="title" />
                <p className="panel-desc">{p.summary}</p>
                {p.stack.length > 0 && <p className="panel-stack">{p.stack.join(", ")}</p>}
                <a className="u-link panel-link" href={`/work/${p.slug}`} data-transition-color={p.color} data-transition-label={p.title}>
                  Read the case study
                </a>
              </div>
              <a className="panel-shot frame" href={`/work/${p.slug}`} tabIndex={-1} aria-hidden="true" data-transition-color={p.color} data-transition-label={p.title} data-cursor-label="View case study">
                <Media media={p.cover} sizes="(min-width: 960px) 50vw, 100vw" priority={lead && i === 0} />
              </a>
            </div>
          </article>
        ))}
      </div>
      {all}
    </section>
  );
}
