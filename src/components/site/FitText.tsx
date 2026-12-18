"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ElementType } from "react";

/**
 * Sets the font size so a single line of text exactly fills its container.
 * Letters are split into spans (`.l`) so the hero intro can animate them.
 *
 * With `em`, the line's width in em, CSS sizes it alone (`.fit--sized`) and it is right from the
 * first paint. FitLine works that out on the server; use it rather than this where possible.
 * Without it, the line stays hidden until it has been measured here.
 */
export function FitText({
  text,
  as: Tag = "span",
  className = "",
  max = 900,
  min = 24,
  fill = 1,
  em = null,
  letters,
  reveal,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  max?: number;
  min?: number;
  fill?: number;
  em?: number | null;
  /** Each character's own width in em, adding up to `em`. */
  letters?: number[];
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
    let first = !em;

    const fit = () => {
      const cs = getComputedStyle(parent);
      const available = (parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * fill;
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

    const ro = new ResizeObserver(() => fit());
    if (!em) {
      fit();
      ro.observe(parent);
      document.fonts?.ready.then(() => fit()).catch(() => {});
    } else {
      // Already sized for its font. Only step in if that font never arrived and a stand-in is showing.
      document.fonts?.ready
        .then(() => {
          const cs = getComputedStyle(el);
          if (document.fonts.check(`${cs.fontWeight} 16px ${cs.fontFamily.split(",")[0]}`, text)) return;
          el.classList.add("fit--loose");
          fit();
          ro.observe(parent);
        })
        .catch(() => {});
    }
    // The theme editor's preview swaps fonts live, which makes the server's widths wrong.
    const refit = () => {
      el.classList.add("fit--loose");
      fit();
      document.fonts?.ready.then(() => fit()).catch(() => {});
    };
    window.addEventListener("pf:refit", refit);
    return () => {
      ro.disconnect();
      window.removeEventListener("pf:refit", refit);
    };
  }, [text, max, min, fill, em]);

  const chars = Array.from(text);
  return (
    <Tag
      ref={ref}
      className={`fit ${em ? "fit--sized is-fit" : ""} ${className}`}
      data-reveal={reveal}
      style={em ? ({ "--em": (em / fill).toFixed(4), "--fit-min": `${min}px`, "--fit-max": `${max}px` } as CSSProperties) : undefined}
    >
      <span className="sr-only">{text}</span>
      <span className="fit-inner" aria-hidden="true">
        {/* Letters are drawn with generated content (see .fit .l::before), so the text exists once in
            the page, in the hidden copy above: search engines, copy and screen readers see it once. */}
        {chars.map((ch, i) => (ch === " " ? <span key={i} className="sp" /> : <span key={i} className="l" data-c={ch} style={{ "--i": i, ...(letters?.[i] ? { "--a": letters[i].toFixed(4) } : {}) } as CSSProperties} />))}
      </span>
    </Tag>
  );
}
