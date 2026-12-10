"use client";

import { useLayoutEffect, useRef, type ElementType } from "react";

/**
 * Sets the font size so a single line of text exactly fills its container.
 * Letters are split into spans (`.l`) so the hero intro can animate them.
 */
export function FitText({
  text,
  as: Tag = "span",
  className = "",
  max = 900,
  min = 24,
  fill = 1,
  reveal,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  max?: number;
  min?: number;
  fill?: number;
  /** Set to "letters" to have the letters rise in when the text scrolls into view. */
  reveal?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const inner = el.querySelector<HTMLElement>(".fit-inner");
    const parent = el.parentElement;
    if (!inner || !parent) return;
    let first = true;

    const fit = () => {
      const cs = getComputedStyle(parent);
      const contentWidth = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const available = contentWidth * fill;
      if (!available) return;
      if (first) el.classList.add("is-measuring");
      el.style.fontSize = "100px";
      const width = inner.getBoundingClientRect().width;
      if (width > 0) {
        const size = Math.max(min, Math.min(max, (100 * available) / width));
        el.style.fontSize = `${Math.floor(size * 100) / 100}px`;
      }
      if (first) {
        el.classList.remove("is-measuring");
        el.classList.add("is-fit");
        first = false;
      }
    };

    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(parent);
    document.fonts?.ready.then(() => fit()).catch(() => {});
    return () => ro.disconnect();
  }, [text, max, min, fill]);

  const chars = Array.from(text);
  return (
    <Tag ref={ref} className={`fit ${className}`} data-reveal={reveal}>
      <span className="sr-only">{text}</span>
      <span className="fit-inner" aria-hidden="true">
        {/* Letters are drawn with generated content (see .fit .l::before), so the text exists once in
            the page, in the hidden copy above: search engines, copy and screen readers see it once. */}
        {chars.map((ch, i) => (ch === " " ? <span key={i} className="sp" /> : <span key={i} className="l" data-c={ch} style={{ "--i": i } as React.CSSProperties} />))}
      </span>
    </Tag>
  );
}
