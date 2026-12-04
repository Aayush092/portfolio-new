"use client";

import { useEffect, useRef } from "react";

/*
 * One shared tooltip for anything with `data-tip`. It anchors to the element, not the pointer:
 * centred above it, flipped below when there is no room, slid sideways to stay 8px inside the
 * window, with the arrow still pointing at the element. It appears after a short pause on mouse
 * hover (instantly when moving between tooltipped items), straight away on keyboard focus, and
 * never on touch. Optional `data-tip-note` adds a second, quieter line.
 */

const SHOW_DELAY = 320;
const WARM_FOR = 700;
const EDGE = 8;
const GAP = 10;

export function Tooltips() {
  const tip = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = tip.current;
    if (!el) return;
    let target: HTMLElement | null = null;
    let timer = 0;
    let hiddenAt = 0;
    let described = false;

    const place = () => {
      if (!target) return;
      const r = target.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const prefer = target.dataset.tipSide === "bottom" ? "bottom" : "top";
      let side = prefer;
      if (side === "top" && r.top - h - GAP < EDGE) side = "bottom";
      else if (side === "bottom" && r.bottom + h + GAP > vh - EDGE) side = "top";
      const cx = r.left + r.width / 2;
      const x = Math.round(Math.max(EDGE, Math.min(vw - w - EDGE, cx - w / 2)));
      const y = Math.round(side === "top" ? r.top - h - GAP : r.bottom + GAP);
      el.style.transform = `translate3d(${x}px,${y}px,0)`;
      el.dataset.side = side;
      if (arrow.current) arrow.current.style.left = `${Math.max(12, Math.min(w - 12, cx - x))}px`;
    };

    const show = (t: HTMLElement) => {
      target = t;
      if (text.current) text.current.textContent = t.dataset.tip ?? "";
      if (note.current) {
        note.current.textContent = t.dataset.tipNote ?? "";
        note.current.hidden = !t.dataset.tipNote;
      }
      el.dataset.state = "measuring";
      place();
      el.dataset.state = "shown";
      const name = (t.getAttribute("aria-label") ?? t.textContent ?? "").trim();
      described = name !== (t.dataset.tip ?? "").trim();
      if (described) t.setAttribute("aria-describedby", "pf-tip");
    };

    const hide = () => {
      clearTimeout(timer);
      if (!target) return;
      if (described) target.removeAttribute("aria-describedby");
      target = null;
      hiddenAt = performance.now();
      el.dataset.state = "hidden";
    };

    const queue = (t: HTMLElement) => {
      clearTimeout(timer);
      if (target === t) return;
      const warm = performance.now() - hiddenAt < WARM_FOR || !!target;
      if (target) hide();
      if (warm) show(t);
      else timer = window.setTimeout(() => show(t), SHOW_DELAY);
    };

    const tipFor = (n: EventTarget | null) => (n instanceof Element ? n.closest<HTMLElement>("[data-tip]") : null);

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const t = tipFor(e.target);
      if (t && t.dataset.tip) queue(t);
    };
    const onOut = (e: PointerEvent) => {
      const from = tipFor(e.target);
      if (!from || from.contains(e.relatedTarget as Node | null)) return;
      if (from === target || !target) hide();
    };
    const onFocus = (e: FocusEvent) => {
      const t = tipFor(e.target);
      if (t?.dataset.tip && (e.target as Element).matches(":focus-visible")) {
        clearTimeout(timer);
        if (target) hide();
        show(t);
      }
    };
    const onBlur = () => hide();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();

    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", hide, { passive: true });
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("resize", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("resize", hide);
    };
  }, []);

  return (
    <div ref={tip} id="pf-tip" className="tip" role="tooltip" data-state="hidden" data-side="top">
      <span className="tip-in">
        <span ref={text} className="tip-text" />
        <span ref={note} className="tip-note" hidden />
        <span ref={arrow} className="tip-arrow" aria-hidden="true" />
      </span>
    </div>
  );
}
