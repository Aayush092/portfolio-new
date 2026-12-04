import { inline, paragraphs } from "@/lib/inline";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { Roll, Words } from "@/components/site/Text";
import { fieldAttrs, resolveHref } from "@/lib/site/render";

export function TextSection({ section }: { section: Section }) {
  const attrs = fieldAttrs(sectionOption<string>(section, "band"));
  const body = paragraphs(sectionOption<string>(section, "body"));
  return (
    <section id={section.anchor || undefined} className={`section text-sec text-sec--${section.variant} ${attrs.style ? "field" : ""}`} {...attrs}>
      <div className="wrap text-sec-grid">
        {section.title && (
          <h2 className="display section-title" data-reveal="title">
            <Words text={section.title} />
          </h2>
        )}
        <div className="text-sec-body" data-reveal="up">
          {body.map((p, i) => (
            <p key={i}>{inline(p)}</p>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaSection({ section }: { section: Section }) {
  const attrs = fieldAttrs(sectionOption<string>(section, "field"), sectionOption<string>(section, "fieldColor"));
  const label = sectionOption<string>(section, "buttonLabel");
  return (
    <section id={section.anchor || undefined} className={`cta ${attrs.style ? "field" : ""}`} {...attrs}>
      <div className="wrap cta-in" data-reveal="title">
        <h2 className="display cta-title">
          <Words text={section.title} />
        </h2>
        {section.intro && <p className="cta-intro">{section.intro}</p>}
        {label && (
          <a className="btn btn-invert" href={resolveHref(sectionOption<string>(section, "buttonHref"), true)}>
            <Roll text={label} />
          </a>
        )}
      </div>
    </section>
  );
}
