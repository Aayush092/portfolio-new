import { FitLine } from "@/components/site/FitLine";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { Words } from "@/components/site/Text";
import { fieldAttrs } from "@/lib/site/render";
import { ContactForm } from "./ContactForm";

export function Contact({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const { site } = ctx;
  const email = site.profile.email;
  const attrs = fieldAttrs(sectionOption<string>(section, "field"), sectionOption<string>(section, "fieldColor"));
  const showForm = sectionOption<boolean>(section, "showForm") && site.features.contactForm;
  const showEmail = sectionOption<boolean>(section, "showEmail") && !!email;
  const c = site.contact;
  const form = showForm ? (
    <ContactForm
      title={section.variant === "form" ? "" : c.formTitle}
      askTiming={c.askTiming}
      timingOptions={c.timingOptions}
      askBudget={c.askBudget}
      budgetOptions={c.budgetOptions}
      privacyNote={c.privacyNote}
    />
  ) : null;
  const booking = c.bookingLabel && c.bookingUrl ? (
    <a className="u-link" href={c.bookingUrl} target="_blank" rel="noopener noreferrer">
      {c.bookingLabel}
    </a>
  ) : null;

  if (section.variant === "form") {
    return (
      <section id={section.anchor || undefined} className={`section contact contact--form ${attrs.style ? "field" : ""}`} {...attrs}>
        <div className="wrap">
          <div className="contact-panel" data-reveal="up">
            <div className="contact-text">
              <h2 className="display section-title">{section.title}</h2>
              {section.intro && <p className="section-intro">{section.intro}</p>}
              {showEmail && (
                <a className="contact-mail" href={`mailto:${email}`}>
                  {email}
                </a>
              )}
              {booking && <p className="contact-alt">{booking}</p>}
            </div>
            {form}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id={section.anchor || undefined} className={`section contact contact--statement ${attrs.style ? "field" : ""}`} {...attrs}>
      <div className="wrap">
        <h2 className="contact-ask" data-reveal="title">
          <Words text={section.title} />
        </h2>
        {showEmail && (
          <a className="contact-big" href={`mailto:${email}`} data-cursor-label="Write to me">
            <FitLine ctx={ctx} asTyped text={email} className="display-email" max={240} reveal="letters" />
          </a>
        )}
        <div className="contact-row" data-reveal="up">
          {section.intro && <p className="contact-intro">{section.intro}</p>}
          {booking && <p className="contact-alt">{booking}</p>}
        </div>
        {form && <div className="contact-form-slot">{form}</div>}
      </div>
    </section>
  );
}
