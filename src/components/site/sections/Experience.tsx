import { SectionHead } from "@/components/site/Chrome";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";

export function Experience({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const items = ctx.site.experience;
  const showSummary = sectionOption<boolean>(section, "showSummary");
  if (!items.length) return null;
  return (
    <section id={section.anchor || undefined} className={`section exp exp--${section.variant}`}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        {section.variant === "timeline" ? (
          <ol className="exp-tl" data-reveal="rows">
            {items.map((e, i) => (
              <li key={e.id} className={e.current ? "is-current" : ""} style={{ "--ri": i } as React.CSSProperties}>
                <span className="exp-node" aria-hidden="true" />
                <p className="exp-period">{e.period}</p>
                <h3 className="exp-role">
                  {e.role}
                  {e.org ? <span>, {e.org}</span> : null}
                </h3>
                {showSummary && e.summary && <p className="exp-summary">{e.summary}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <ol className="exp-table" data-reveal="rows">
            {items.map((e, i) => (
              <li key={e.id} style={{ "--ri": i } as React.CSSProperties}>
                <span className="exp-period display-num">{e.period}</span>
                <span className="exp-role">
                  {e.role}
                  {e.org ? <span>, {e.org}</span> : null}
                </span>
                {showSummary && <span className="exp-summary">{e.summary}</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
