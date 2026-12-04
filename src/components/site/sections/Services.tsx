import { Availability, SectionHead } from "@/components/site/Chrome";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { Roll } from "@/components/site/Text";
import { fieldAttrs, resolveHref } from "@/lib/site/render";

const STATUS_LABEL = { open: "Open", waitlist: "Waitlist", closed: "Not taking new work" } as const;

export function Services({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const { site } = ctx;
  const services = site.services;
  const attrs = fieldAttrs(sectionOption<string>(section, "band"));
  const showStatus = sectionOption<boolean>(section, "showStatus");
  const showTerms = sectionOption<boolean>(section, "showTerms");
  const ctaLabel = sectionOption<string>(section, "ctaLabel");
  const ctaHref = resolveHref(sectionOption<string>(section, "ctaHref"), true);

  const status = (s: (typeof services)[number]) =>
    showStatus ? (
      <span className={`badge badge--${s.status}`}>
        <i aria-hidden="true" />
        {s.note || STATUS_LABEL[s.status]}
      </span>
    ) : null;

  const foot =
    sectionOption<boolean>(section, "showAvailability") || ctaLabel ? (
      <div className="svc-foot">
        {sectionOption<boolean>(section, "showAvailability") ? <Availability profile={site.profile} /> : <span />}
        {ctaLabel && (
          <a className="btn btn-primary" href={ctaHref}>
            <Roll text={ctaLabel} />
          </a>
        )}
      </div>
    ) : null;

  return (
    <section id={section.anchor || undefined} className={`section svc svc--${section.variant} ${attrs.style ? "field" : ""}`} {...attrs}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        {section.variant === "rows" && (
          <ul className="svc-rows" data-reveal="rows">
            {services.map((s, i) => (
              <li key={s.id} style={{ "--ri": i } as React.CSSProperties}>
                <a className="svc-row" href={ctaHref} data-cursor-label="Start a conversation">
                  <span className="svc-row-head">
                    <span className="svc-row-no" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="display svc-row-title">{s.title}</span>
                  </span>
                  <span className="svc-row-body">
                    <span className="svc-desc">{s.description}</span>
                    <span className="svc-row-meta">
                      {showTerms && s.terms && <span className="svc-terms">{s.terms}</span>}
                      {status(s)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {section.variant === "columns" && (
          <ul className="svc-cols" data-reveal="rows">
            {services.map((s, i) => (
              <li key={s.id} className="svc-col" style={{ "--ri": i } as React.CSSProperties}>
                <h3 className="svc-col-title">{s.title}</h3>
                <p className="svc-desc">{s.description}</p>
                {showTerms && s.terms && <p className="svc-terms">{s.terms}</p>}
                {status(s)}
              </li>
            ))}
          </ul>
        )}
        {section.variant === "panel" && (
          <ul className="svc-panel" data-reveal="rows">
            {services.map((s, i) => (
              <li key={s.id} className="svc-item" style={{ "--ri": i } as React.CSSProperties}>
                <div>
                  <h3 className="svc-col-title">{s.title}</h3>
                  <p className="svc-desc">{s.description}</p>
                </div>
                <div className="svc-item-meta">
                  {status(s)}
                  {showTerms && s.terms && <span className="svc-terms">{s.terms}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {foot}
      </div>
    </section>
  );
}
