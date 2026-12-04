"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

/**
 * Sticky navigation: gains a backdrop once the page scrolls, slides away while the visitor
 * reads down the page and comes back as soon as they scroll up.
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
  return null;
}

export function MobileMenu({ links, name }: { links: { label: string; href: string }[]; name: string }) {
  const [open, setOpen] = useState(false);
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
      <AnimatePresence>
        {open && (
          <motion.div
            className="mobile-menu"
            data-lenis-prevent=""
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.5, ease: [0.7, 0, 0.2, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="mobile-menu-head">
              <span className="nav-brand">{name}</span>
              <button type="button" className="nav-icon" aria-label="Close menu" onClick={() => setOpen(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <ul>
              {links.map((l, i) => (
                <motion.li key={l.href + l.label} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.5, ease: [0.2, 0.9, 0.1, 1] }}>
                  <a className="display" href={l.href} onClick={() => setOpen(false)}>
                    {l.label}
                  </a>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
