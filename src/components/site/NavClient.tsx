"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { usePresence } from "./presence";

/**
 * Sticky navigation: gains a backdrop and gets slimmer once the page scrolls, and underlines the
 * link to the section in view. On small screens it slides away while the visitor reads down the
 * page and comes back as soon as they scroll up (see .is-hidden in motion.css).
 */
export function NavScrollState({ sticky }: { sticky: boolean }) {
  const pathname = usePathname();
  useEffect(() => {
    if (!sticky) return;
    const el = document.querySelector<HTMLElement>(".nav-wrap");
    if (!el) return;
    let last = window.scrollY;
    let locked = false;
    const on = () => {
      const y = window.scrollY;
      el.classList.toggle("is-scrolled", y > 8);
      if (!locked && Math.abs(y - last) > 6) {
        const hide = y > last && y > window.innerHeight * 0.6 && !el.contains(document.activeElement);
        el.classList.toggle("is-hidden", hide);
        last = y;
      }
    };
    const lock = (e: Event) => {
      locked = !!(e as CustomEvent<boolean>).detail;
      if (locked) el.classList.remove("is-hidden");
    };
    el.classList.remove("is-hidden");
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("pf:scroll-lock", lock);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("pf:scroll-lock", lock);
    };
  }, [sticky, pathname]);

  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".nav-main .nav-link"));
    const mark = (match: (a: HTMLAnchorElement) => boolean) => links.forEach((a) => (match(a) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    // Project pages belong to Work, whichever way its link is written.
    if (pathname !== "/") {
      const root = pathname.split("/")[1];
      mark((a) => a.hash === `#${root}` || a.pathname === `/${root}`);
      return;
    }
    if (!sticky) return;
    const targets = new Map<Element, string>();
    for (const a of links) {
      const el = a.pathname === "/" && a.hash.length > 1 ? document.getElementById(decodeURIComponent(a.hash.slice(1))) : null;
      if (el) targets.set(el, a.hash);
    }
    // A thin line a third of the way down the screen decides which section counts as current.
    const under = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) under.add(e.target);
        else under.delete(e.target);
        const now = [...under].map((el) => targets.get(el)).at(-1);
        mark((a) => !!now && a.pathname === "/" && a.hash === now);
      },
      { rootMargin: "-33% 0px -66% 0px" },
    );
    targets.forEach((_, el) => io.observe(el));
    return () => {
      io.disconnect();
      mark(() => false);
    };
  }, [sticky, pathname]);
  return null;
}

export function MobileMenu({ links, name }: { links: { label: string; href: string }[]; name: string }) {
  const [open, setOpen] = useState(false);
  const menu = usePresence(open, 450);
  const pathname = usePathname();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    window.dispatchEvent(new CustomEvent("pf:scroll-lock", { detail: open }));
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button ref={btn} type="button" className="nav-icon nav-menu-btn" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
        <Icon name={open ? "x" : "menu"} size={20} />
      </button>
      {menu.mounted && (
        <div className="mobile-menu" data-lenis-prevent="" data-state={menu.state} role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-menu-head">
            <span className="nav-brand">{name}</span>
            <button type="button" className="nav-icon" aria-label="Close menu" onClick={() => setOpen(false)}>
              <Icon name="x" size={20} />
            </button>
          </div>
          <ul>
            {links.map((l, i) => (
              <li key={l.href + l.label} style={{ "--i": i } as React.CSSProperties}>
                <a className="display" href={l.href} onClick={() => setOpen(false)}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
