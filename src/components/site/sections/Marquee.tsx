import { Fragment } from "react";
import type { Section } from "@/lib/site/schema";
import { sectionOption } from "@/lib/site/sections";
import { fieldAttrs } from "@/lib/site/render";

function Separator({ kind }: { kind: string }) {
  if (kind === "slash") return <span className="mq-sep mq-sep--text">/</span>;
  if (kind === "dot") return <span className="mq-sep mq-sep--dot" />;
  return (
    <svg className={`mq-sep mq-sep--${kind === "plus" ? "plus" : "star"}`} viewBox="0 0 24 24" aria-hidden="true">
      {kind === "plus" ? <path d="M12 3v18M3 12h18" /> : <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />}
    </svg>
  );
}

/** An endless band of words. The motion layer moves it, speeding up with scroll velocity. */
export function Marquee({ section }: { section: Section }) {
  const items = String(sectionOption<string>(section, "items"))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length) return null;
  const attrs = fieldAttrs(sectionOption<string>(section, "field"), sectionOption<string>(section, "fieldColor"));
  const sep = sectionOption<string>(section, "separator");
  const group = (
    <div className="mq-group">
      {items.map((w, i) => (
        <Fragment key={i}>
          <span className={`mq-word display ${section.variant === "outline" && i % 2 ? "is-outline" : ""}`}>{w}</span>
          <Separator kind={sep} />
        </Fragment>
      ))}
    </div>
  );
  return (
    <section
      id={section.anchor || undefined}
      className={`mq mq--${sectionOption<string>(section, "size")} ${attrs.style ? "field" : ""}`}
      {...attrs}
      aria-label={items.join(", ")}
      data-speed={sectionOption<number>(section, "speed")}
      data-dir={sectionOption<string>(section, "direction") === "right" ? 1 : -1}
      data-boost={sectionOption<boolean>(section, "scrollBoost") ? 1 : 0}
    >
      <div className="mq-track" aria-hidden="true">
        {group}
        {group}
        {group}
      </div>
    </section>
  );
}
