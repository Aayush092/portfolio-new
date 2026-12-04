"use client";

export type Mode = "light" | "dark";
export type Choice = Mode | "system";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function storedChoice(): Choice {
  try {
    const s = localStorage.getItem("pf-theme");
    return s === "light" || s === "dark" ? s : "system";
  } catch {
    return "system";
  }
}

export function currentMode(): Mode {
  const attr = document.documentElement.dataset.theme;
  if (attr === "light" || attr === "dark") return attr;
  return getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "dark" : "light";
}

function apply(choice: Choice) {
  const root = document.documentElement;
  try {
    if (choice === "system") localStorage.removeItem("pf-theme");
    else localStorage.setItem("pf-theme", choice);
  } catch {}
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;
  window.dispatchEvent(new CustomEvent("pf:theme", { detail: currentMode() }));
}

/**
 * Switches appearance. Where the browser supports view transitions, the new mode grows
 * as a circle from `origin`; elsewhere every colour cross-fades.
 */
export function setChoice(choice: Choice, origin?: { x: number; y: number }) {
  const root = document.documentElement;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished?: Promise<void> } };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector('.site[data-motion="off"]');
  if (reduced) {
    apply(choice);
    return currentMode();
  }
  if (!doc.startViewTransition) {
    root.classList.add("theme-fade");
    apply(choice);
    setTimeout(() => root.classList.remove("theme-fade"), 700);
    return currentMode();
  }
  const x = origin?.x ?? window.innerWidth - 40;
  const y = origin?.y ?? 40;
  root.style.setProperty("--vt-x", `${x}px`);
  root.style.setProperty("--vt-y", `${y}px`);
  root.style.setProperty("--vt-r", `${Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))}px`);
  root.classList.add("vt-theme");
  const vt = doc.startViewTransition(() => apply(choice));
  vt.finished?.finally(() => root.classList.remove("vt-theme"));
  return currentMode();
}

export function toggleMode(origin?: { x: number; y: number }) {
  return setChoice(currentMode() === "dark" ? "light" : "dark", origin);
}

/** Calls back when the operating system switches between light and dark. */
export function onSystemChange(cb: () => void) {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
