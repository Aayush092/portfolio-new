"use client";

import { useState } from "react";
import type { ProjectDTO } from "@/lib/content/types";
import { isHex, readableOn } from "@/lib/color";

/** A typographic list of projects; the hovered or focused row swaps in a preview of that project. */
export function WorkIndex({ projects, covers }: { projects: ProjectDTO[]; covers: React.ReactNode[] }) {
  const [active, setActive] = useState(0);
  const current = projects[active];
  return (
    <div className="windex">
      <ul className="windex-rows" data-reveal="rows">
        {projects.map((p, i) => (
          <li key={p.id} className="windex-row" style={{ "--ri": i, "--row": p.color, "--row-fg": isHex(p.color) ? readableOn(p.color) : undefined } as React.CSSProperties}>
            <a
              href={`/work/${p.slug}`}
              className={`windex-link ${i === active ? "is-on" : ""}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              data-transition-color={p.color}
              data-transition-label={p.title}
              data-cursor-label="View case study"
            >
              <span className="windex-sweep" aria-hidden="true" />
              <span className="windex-mark" aria-hidden="true" />
              <span className="windex-name display-alt">{p.title}</span>
              <span className="windex-year">{p.year ?? ""}</span>
              <span className="windex-desc">{p.summary}</span>
            </a>
          </li>
        ))}
      </ul>
      <figure className="windex-preview" aria-hidden="true" data-reveal="clip">
        <div className="windex-frame">
          {covers.map((cover, i) => (
            <div key={projects[i].id} className={`windex-shot ${i === active ? "is-on" : ""}`}>
              {cover}
            </div>
          ))}
        </div>
        {current && (
          <figcaption className="windex-cap">
            <strong>{current.client || current.title}</strong>
            <span>{current.stack.join(", ")}</span>
          </figcaption>
        )}
      </figure>
    </div>
  );
}
