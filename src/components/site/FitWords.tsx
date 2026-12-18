"use client";

import { useLayoutEffect, useRef, type ElementType } from "react";
import { Words } from "./Text";

/**
 * A large title that wraps between words and never inside one. When the longest word is wider than
 * the column, which depends on the theme's font, the whole title shrinks until it fits.
 */
export function FitWords({ text, as: Tag = "h3", className, reveal }: { text: string; as?: ElementType; className?: string; reveal?: string }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const fit = () => {
      el.style.fontSize = "";
      const room = el.clientWidth;
      const widest = Math.max(0, ...Array.from(el.querySelectorAll<HTMLElement>(".rw-in"), (w) => w.scrollWidth));
      // 1% short of the edge, because letter widths do not scale exactly with the font size.
      if (room && widest > room) el.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(el).fontSize) * room * 0.99) / widest)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(parent);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [text]);

  return (
    <Tag ref={ref} className={className} data-reveal={reveal}>
      <Words text={text} />
    </Tag>
  );
}
