/*
 * On a first visit the home page lays out only what is near the screen: the boot script in
 * layout.tsx puts `lazy` on <html>, and site.css then skips the sections further down until they
 * come close. That keeps a phone responsive while the page starts. Once things are calm the rest is
 * laid out too, a section at a time, so heights, jumps and scroll effects are exact from then on.
 */

const root = () => document.documentElement;

/** Lays out everything at once. Call it before measuring or jumping to a section further down. */
export function settleAll() {
  root().classList.remove("lazy");
}

/** Lays out the skipped sections one by one in idle moments: at the first sign of the visitor, or after a few seconds. */
export function settleGradually() {
  if (!root().classList.contains("lazy")) return () => {};
  const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 60));
  const signs = ["pointerdown", "pointermove", "touchstart", "wheel", "keydown", "scroll"] as const;
  let started = false;
  let stopped = false;
  const step = () => {
    if (stopped) return;
    const next = document.querySelector("main > section:not(:first-child):not([data-laid])");
    if (!next || !root().classList.contains("lazy")) return settleAll();
    next.setAttribute("data-laid", "");
    idle(() => requestAnimationFrame(step));
  };
  const start = () => {
    if (started) return;
    started = true;
    clearTimeout(timer);
    signs.forEach((s) => window.removeEventListener(s, start));
    idle(step);
  };
  const timer = window.setTimeout(start, 4000);
  signs.forEach((s) => window.addEventListener(s, start, { passive: true }));
  return () => {
    stopped = true;
    clearTimeout(timer);
    signs.forEach((s) => window.removeEventListener(s, start));
    settleAll();
  };
}

/** True while an element sits in a section that has not been laid out yet. Measuring it would force that work. */
export function isSkipped(el: Element) {
  return root().classList.contains("lazy") && typeof el.checkVisibility === "function" && !el.checkVisibility({ contentVisibilityAuto: true });
}
