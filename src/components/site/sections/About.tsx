import { Icon } from "@/components/Icon";
import { SectionHead } from "@/components/site/Chrome";
import { Media } from "@/components/site/Media";
import { inline, paragraphs } from "@/lib/inline";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { initials, prettyUrl } from "@/lib/site/render";

export function About({ section, ctx }: { section: Section; ctx: SiteContext }) {
  const { site, portrait, cv } = ctx;
  const paras = paragraphs(site.profile.bio);
  const [first, ...rest] = paras;
  const showPortrait = sectionOption<boolean>(section, "showPortrait");

  const links = (
    <div className="about-links">
      {sectionOption<boolean>(section, "showSocials") &&
        site.profile.socials.map((s) => (
          <a key={s.id} className="btn btn-ghost btn-sm" href={s.url} target="_blank" rel="noopener noreferrer" data-tip={prettyUrl(s.url)} data-tip-note="Opens in a new tab">
            {s.label}
          </a>
        ))}
      {sectionOption<boolean>(section, "showCv") && cv && (
        <a className="btn btn-ghost btn-sm" href={cv.url} download data-native="">
          <Icon name="download" size={16} /> Download CV
        </a>
      )}
    </div>
  );

  const portraitEl = showPortrait ? (
    <figure className="about-portrait frame" data-reveal="clip">
      {portrait ? (
        <Media media={portrait} sizes="(min-width: 960px) 30vw, 80vw" />
      ) : (
        <span className="portrait-placeholder" role="img" aria-label="Portrait placeholder">
          <span className="display">{initials(site.profile.name)}</span>
        </span>
      )}
    </figure>
  ) : null;

  return (
    <section id={section.anchor || undefined} className={`section about about--${section.variant} ${showPortrait ? "" : "about--no-portrait"}`}>
      <div className="wrap">
        <SectionHead title={section.title} intro={section.intro} />
        <div className="about-grid">
          {portraitEl}
          <div className="about-text" data-reveal="up">
            {first && <p className="about-lede">{inline(first)}</p>}
            {rest.map((p, i) => (
              <p key={i} className="about-para">
                {inline(p)}
              </p>
            ))}
            {links}
          </div>
        </div>
      </div>
    </section>
  );
}
