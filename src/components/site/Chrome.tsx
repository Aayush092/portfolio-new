import type { CSSProperties } from "react";
import { Icon } from "@/components/Icon";
import { FitLine } from "./FitLine";
import { Roll, Words } from "./Text";
import type { SiteContext } from "@/lib/site/context";
import type { Profile } from "@/lib/site/schema";
import { isExternal, prettyUrl, resolveHref } from "@/lib/site/render";
import { CommandButton } from "./CommandMenu";
import { MobileMenu, NavScrollState } from "./NavClient";
import { ThemeToggle } from "./ThemeToggle";

/** Colours a nav or footer to match the band beside it; `data-field` lets dark mode treat it the same way. */
export type Tone = { style?: CSSProperties; "data-field"?: string };

export function Nav({ ctx, onHome, tone }: { ctx: SiteContext; onHome: boolean; tone?: Tone }) {
  const { site } = ctx;
  const nav = site.nav;
  const links = nav.items.map((i) => ({ label: i.label, href: resolveHref(i.href, onHome) }));
  return (
    <header className={`nav-wrap ${nav.sticky ? "is-sticky" : ""} ${tone?.style ? "tone" : ""}`} {...tone}>
      <div className="wrap nav">
        <a className="nav-brand" href="/">
          {site.profile.name}
        </a>
        <nav aria-label="Main" className="nav-main">
          <ul className="nav-links">
            {links.map((l) => (
              <li key={l.href + l.label}>
                <a className="nav-link" href={l.href} {...(isExternal(l.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  <Roll text={l.label} />
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="nav-tools">
          {nav.showCommandMenu && site.features.commandMenu && <CommandButton />}
          {nav.showThemeToggle && site.theme.allowToggle && <ThemeToggle />}
          {nav.cta.show && nav.cta.label && (
            <a className="btn btn-primary btn-sm nav-cta" href={resolveHref(nav.cta.href, onHome)}>
              <Roll text={nav.cta.label} />
            </a>
          )}
          <MobileMenu links={links} name={site.profile.name} />
        </div>
      </div>
      <NavScrollState sticky={nav.sticky} />
    </header>
  );
}

/** `quiet` sets the sign-off name small, for pages that already end on a huge "Next project" title. */
export function Footer({ ctx, tone, quiet = false }: { ctx: SiteContext; tone?: Tone; quiet?: boolean }) {
  const { site } = ctx;
  const year = new Date().getFullYear();
  const big = site.footer.bigName ? site.footer.bigNameText.trim() || site.profile.name : "";
  return (
    <footer className={`footer ${tone?.style ? "field" : ""} ${big ? (quiet ? "footer--quiet" : "footer--big") : ""}`} {...tone}>
      {big && (
        <div className="wrap footer-big">
          <FitLine ctx={ctx} text={big} className="display footer-name" max={quiet ? 44 : 900} reveal="letters" />
        </div>
      )}
      <div className="wrap footer-in">
        <p className="footer-note">
          © {year} {site.profile.name}
          {site.footer.note ? <span>{site.footer.note}</span> : null}
        </p>
        {site.footer.showSocials && site.profile.socials.length > 0 && (
          <ul className="footer-links">
            {site.profile.socials.map((s) => (
              <li key={s.id}>
                <a className="footer-link" href={s.url} target="_blank" rel="noopener noreferrer" data-tip={prettyUrl(s.url)} data-tip-note="Opens in a new tab">
                  <Roll text={s.label} />
                </a>
              </li>
            ))}
          </ul>
        )}
        {site.footer.showBackToTop && (
          <a className="footer-top" href="#top">
            Back to top <Icon name="arrowUp" size={16} />
          </a>
        )}
      </div>
    </footer>
  );
}

export function Availability({ profile, compact = false }: { profile: Profile; compact?: boolean }) {
  const a = profile.availability;
  if (!a.label) return null;
  return (
    <p className={`avail avail--${a.status} ${compact ? "avail--compact" : ""}`}>
      <span className="avail-dot" aria-hidden="true" />
      <span>
        <strong>{a.label}</strong>
        {!compact && a.note ? <span className="avail-note">{a.note}</span> : null}
      </span>
    </p>
  );
}

export function SectionHead({ title, intro, className = "" }: { title: string; intro?: string; className?: string }) {
  if (!title && !intro) return null;
  return (
    <div className={`section-head ${className}`} data-reveal="title">
      {title && (
        <h2 className="display section-title">
          <Words text={title} />
        </h2>
      )}
      {intro && <p className="section-intro">{intro}</p>}
    </div>
  );
}
