"use client";

import { useEffect, useState } from "react";

/** Filters the server-rendered project list by tag without a round trip. */
export function WorkFilter({ tags }: { tags: string[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>("[data-tags]");
    let shown = 0;
    items.forEach((el) => {
      const match = !active || (el.dataset.tags ?? "").split("|").includes(active);
      el.hidden = !match;
      if (match) shown++;
    });
    const empty = document.querySelector<HTMLElement>(".wp-empty");
    if (empty) empty.hidden = shown > 0;
  }, [active]);

  if (!tags.length) return null;
  return (
    <div className="wp-filters" role="group" aria-label="Filter projects">
      <button type="button" className={`chip ${active === null ? "is-on" : ""}`} aria-pressed={active === null} onClick={() => setActive(null)}>
        All
      </button>
      {tags.map((t) => (
        <button key={t} type="button" className={`chip ${active === t ? "is-on" : ""}`} aria-pressed={active === t} onClick={() => setActive(active === t ? null : t)}>
          {t}
        </button>
      ))}
    </div>
  );
}
