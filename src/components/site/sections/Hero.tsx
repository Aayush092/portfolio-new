import type { CommandItem } from "@/components/site/CommandMenu";
import { InlineCommand } from "@/components/site/CommandMenu";
import { Availability } from "@/components/site/Chrome";
import { LocalClock } from "@/components/site/Clock";
import { FitLine } from "@/components/site/FitLine";
import { Roll } from "@/components/site/Text";
import type { SiteContext } from "@/lib/site/context";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { fieldAttrs, resolveHref } from "@/lib/site/render";

export function Hero({ section, ctx, commands }: { section: Section; ctx: SiteContext; commands: CommandItem[] }) {
  const p = ctx.site.profile;
  const o = <T extends string | boolean>(k: string) => sectionOption<T>(section, k);
  const attrs = fieldAttrs(o<string>("field"), o<string>("fieldColor"));
  const cls = `hero hero--${section.variant} ${attrs.style ? "field" : ""}`;
  const place = p.location.split(",")[0]?.trim() ?? "";

  const actions = (
    <div className="hero-actions">
      {o<string>("primaryLabel") && (
        <a className="btn btn-primary" href={resolveHref(o<string>("primaryHref"), true)}>
          <Roll text={o<string>("primaryLabel")} />
        </a>
      )}
      {o<string>("secondaryLabel") && (
        <a className="btn btn-ghost" href={resolveHref(o<string>("secondaryHref"), true)}>
          <Roll text={o<string>("secondaryLabel")} />
        </a>
      )}
    </div>
  );
  const clock = o<boolean>("showClock") && p.timezone ? <LocalClock timeZone={p.timezone} place={o<boolean>("showLocation") ? "" : place} tip={place ? `My local time in ${place}` : "My local time"} /> : null;
  const meta = (
    <div className="hero-meta">
      {o<boolean>("showAvailability") && <Availability profile={p} />}
      {o<boolean>("showLocation") && p.location && <p className="hero-location">{p.location}</p>}
      {clock}
    </div>
  );
  const cue = o<boolean>("showScrollCue") ? (
    <span className="hero-cue" aria-hidden="true">
      <span>Scroll</span>
      <i />
    </span>
  ) : null;

  if (section.variant === "console") {
    return (
      <header id={section.anchor || undefined} className={cls} {...attrs}>
        <div className="wrap hero-console">
          <div className="hero-console-text">
            {o<boolean>("showAvailability") && <Availability profile={p} compact />}
            <h1 className="display hero-headline">{p.headline || p.name}</h1>
            {o<boolean>("showIntro") && p.intro && <p className="hero-intro">{p.intro}</p>}
            {actions}
            {clock && <div className="hero-console-clock">{clock}</div>}
          </div>
          <div className="hero-console-cmd">
            <InlineCommand items={commands} email={p.email} />
          </div>
        </div>
      </header>
    );
  }

  if (section.variant === "statement") {
    return (
      <header id={section.anchor || undefined} className={cls} {...attrs}>
        <div className="wrap">
          <FitLine ctx={ctx} as="h1" text={p.name} className="display hero-name" max={300} />
          <div className="hero-statement-grid">
            <div>
              {o<boolean>("showIntro") && p.headline && <p className="hero-lede">{p.headline}</p>}
              {o<boolean>("showIntro") && p.intro && <p className="hero-intro">{p.intro}</p>}
            </div>
            <div className="hero-side">
              {meta}
              {actions}
            </div>
          </div>
        </div>
        {cue}
      </header>
    );
  }

  return (
    <header id={section.anchor || undefined} className={cls} {...attrs}>
      <div className="wrap hero-poster">
        <FitLine ctx={ctx} as="h1" text={p.name} className="display hero-name" max={1400} />
        <div className="hero-foot">
          {o<boolean>("showIntro") && <p className="hero-lede">{p.headline}</p>}
          {meta}
          {actions}
        </div>
      </div>
      {cue}
    </header>
  );
}
