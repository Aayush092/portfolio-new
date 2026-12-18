"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { isSkipped } from "@/components/site/settle";

type Item = { value: string; label: string };

/** Splits "80%+" into what comes before the number, the number and what follows. Small or fractional values stay still. */
function parts(value: string) {
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(value);
  const n = m ? Number(m[2].replace(/,/g, "")) : NaN;
  return m && n >= 10 && !/^[./]\d/.test(m[3]) ? { before: m[1], n, after: m[3], grouped: m[2].includes(",") } : null;
}

/**
 * The figures of a Numbers section. The server sends the final values, so they are right without
 * scripts, in search results and for screen readers; the count only changes what is drawn.
 */
export function CountUp({ items, count }: { items: Item[]; count: boolean }) {
  const ref = useRef<HTMLUListElement>(null);

  // One size for every figure, small enough that the widest fits its column in any theme font.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.setProperty("--fit", "1");
      const values = Array.from(el.querySelectorAll<HTMLElement>(".num-value"));
      const ratio = Math.min(1, ...values.map((v) => v.clientWidth / Math.max(1, v.scrollWidth)));
      el.style.setProperty("--fit", ratio < 1 ? (ratio * 0.98).toFixed(3) : "1");
    };
    // The observer reports once at the start, and only when the section is laid out: until then, measuring would force it.
    let raf = 0;
    const soon = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    const ro = new ResizeObserver(soon);
    ro.observe(el);
    document.fonts?.ready.then(() => isSkipped(el) || soon()).catch(() => {});
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [items]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !count) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || el.closest<HTMLElement>(".site")?.dataset.motion === "off") return;
    const runs = Array.from(el.querySelectorAll<HTMLElement>(".num-run")).flatMap((node) => {
      const p = parts(node.dataset.value ?? "");
      return p ? [{ node, ...p }] : [];
    });
    if (!runs.length) return;
    const draw = (progress: number) => {
      for (const r of runs) {
        const n = Math.round(r.n * progress);
        r.node.textContent = `${r.before}${r.grouped ? n.toLocaleString("en-US") : n}${r.after}`;
      }
    };
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const step = (t: number) => {
          const x = Math.min(1, Math.max(0, (t - start) / 1400));
          draw(1 - (1 - x) ** 4);
          if (x < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.35 },
    );
    draw(0);
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      draw(1);
    };
  }, [items, count]);

  return (
    <ul ref={ref} className="nums-grid" data-reveal="rows" style={{ "--n": Math.min(4, items.length) } as CSSProperties}>
      {items.map((it, i) => (
        <li key={i} className="num" style={{ "--ri": i } as CSSProperties}>
          {/* The hidden copy holds the final width, so the figure beside it can't shift while counting. */}
          <p className="num-value">
            <span className="num-size">{it.value}</span>
            <span className="num-run" data-value={it.value} aria-hidden="true">
              {it.value}
            </span>
          </p>
          <p className="num-label">{it.label}</p>
        </li>
      ))}
    </ul>
  );
}
