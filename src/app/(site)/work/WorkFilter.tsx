"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

const PARAM = "filter";
const NONE: string[] = [];

/**
 * Filters a server-rendered list of projects or notes without a round trip: by group with the chips, or by
 * any technology with the picker. The choice is kept in the address, so a filtered list can be
 * linked to; the Skills section does that.
 */
export function WorkFilter({ groups, techs = NONE, noun = "project" }: { groups: string[]; techs?: string[]; noun?: string }) {
  const [active, setActive] = useState<string | null>(null);
  const [shown, setShown] = useState<number | null>(null);

  // The page is static, so the address is only known in the browser.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get(PARAM)?.toLowerCase();
    if (wanted) setActive([...groups, ...techs].find((t) => t.toLowerCase() === wanted) ?? null);
  }, [groups, techs]);

  useEffect(() => {
    let n = 0;
    document.querySelectorAll<HTMLElement>("[data-tags]").forEach((el) => {
      const match = !active || (el.dataset.tags ?? "").split("|").includes(active);
      el.hidden = !match;
      if (match) n++;
    });
    setShown(n);
    const empty = document.querySelector<HTMLElement>(".wp-empty");
    if (empty) empty.hidden = n > 0;
  }, [active]);

  const pick = (value: string | null) => {
    setActive(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(PARAM, value);
    else url.searchParams.delete(PARAM);
    window.history.replaceState(null, "", url);
  };

  if (!groups.length && !techs.length) return null;
  const tech = active && !groups.includes(active) ? active : "";
  return (
    <div className="wp-filterbar">
      <div className="wp-filters" role="group" aria-label={`Filter ${noun}s`}>
        <button type="button" className={`chip ${active === null ? "is-on" : ""}`} aria-pressed={active === null} onClick={() => pick(null)}>
          All
        </button>
        {groups.map((t) => (
          <button key={t} type="button" className={`chip ${active === t ? "is-on" : ""}`} aria-pressed={active === t} onClick={() => pick(active === t ? null : t)}>
            {t}
          </button>
        ))}
        {techs.length > 0 && (
          <label className={`chip wp-tech ${tech ? "is-on" : ""}`}>
            <span className="sr-only">Built with</span>
            <select value={tech} onChange={(e) => pick(e.target.value || null)}>
              <option value="">Built with…</option>
              {techs.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={16} />
          </label>
        )}
      </div>
      <p className="wp-count" role="status">
        {active && shown !== null ? `${shown} ${shown === 1 ? noun : `${noun}s`} ${tech ? `built with ${tech}` : `in ${active}`}` : ""}
      </p>
    </div>
  );
}
