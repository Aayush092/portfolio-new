"use client";

import { useEffect, useState } from "react";

/**
 * Keeps something on the page while its closing animation plays. Give the element
 * `data-state={state}`; motion.css animates `open` and `closed`.
 */
export function usePresence(open: boolean, exitMs: number) {
  const [lingering, setLingering] = useState(open);
  useEffect(() => {
    if (open) {
      setLingering(true);
      return;
    }
    const t = setTimeout(() => setLingering(false), exitMs);
    return () => clearTimeout(t);
  }, [open, exitMs]);
  return { mounted: open || lingering, state: open ? "open" : "closed" } as const;
}

/** Moves a highlight over `target`. It slides there, except the first time, when it just appears. */
export function slideHighlight(box: HTMLElement | null, target: HTMLElement | null | undefined) {
  if (!box) return;
  box.style.opacity = target ? "1" : "0";
  if (!target) return;
  const first = !box.style.height;
  if (first) box.style.transition = "none";
  box.style.transform = `translateY(${target.offsetTop}px)`;
  box.style.height = `${target.offsetHeight}px`;
  if (first) {
    void box.offsetHeight;
    box.style.transition = "";
  }
}
