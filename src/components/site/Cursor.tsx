"use client";

import { useEffect, useRef } from "react";

/*
 * The pointer itself is a hardware cursor: a small dot drawn once to an image and handed to
 * CSS `cursor`, so it moves at the operating system's speed and never stutters, even while the
 * page is busy. On top of that sit two pieces drawn by the page:
 *
 *  - a ring that trails the pointer and grows over anything clickable, and
 *  - a label chip ("View case study →") that sits beside the pointer over project previews,
 *    flipping to the other side near the edges of the window so it is never cut off.
 *
 * Magnetic buttons and card tilt run in the same animation loop, which stops whenever nothing
 * is moving.
 */

const CLICKABLE = "a[href], button:not(:disabled), [role='button'], label[for], summary, select, .chip, [data-cursor-hot]";
const TYPING = "input:not([type='checkbox']):not([type='radio']):not([type='submit']):not([type='button']), textarea, [contenteditable='true']";
// Opt-in attribute is `data-magnet`, not `data-magnetic`: `.site` carries `data-magnetic="on"` as
// the theme setting, and matching it would pull the whole page towards the pointer.
const MAGNETIC = ".btn, .nav-icon, .nav-cmd, .footer-top, [data-magnet]";

type Magnet = { el: HTMLElement; x: number; y: number; tx: number; ty: number; on: boolean };

/** Frame-rate independent easing: the same feel at 60 Hz, 120 Hz or after a dropped frame. */
const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

function drawDot(fill: string, edge: string, scale: number) {
  const size = 20 * scale;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return "";
  g.beginPath();
  g.arc(size / 2, size / 2, 4.25 * scale, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.5 * scale;
  g.strokeStyle = edge;
  g.stroke();
  return c.toDataURL("image/png");
}

/** Writes the hardware cursor rules, in the current theme's text and background colours. */
function paintHardwareCursor(site: HTMLElement) {
  const cs = getComputedStyle(site);
  const fill = cs.getPropertyValue("--c-text").trim() || "#111";
  const edge = cs.getPropertyValue("--c-bg").trim() || "#fff";
  const one = drawDot(fill, edge, 1);
  const two = drawDot(fill, edge, 2);
  if (!one) return;
  const candidates = [
    `image-set(url("${one}") 1x, url("${two}") 2x) 10 10, auto`,
    `-webkit-image-set(url("${one}") 1x, url("${two}") 2x) 10 10, auto`,
    `url("${one}") 10 10, auto`,
  ];
  const decl = candidates.find((d) => CSS.supports("cursor", d)) ?? candidates[2];
  let style = document.getElementById("pf-cursor-style") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "pf-cursor-style";
    document.head.appendChild(style);
  }
  style.textContent =
    `.site.has-cursor,.site.has-cursor *{cursor:${decl}}` +
    `.site.has-cursor :is(${TYPING}){cursor:text}` +
    `.site.has-cursor :disabled{cursor:not-allowed}`;
}

export function Cursor({ cursor, magnetic, tilt }: { cursor: boolean; magnetic: boolean; tilt: boolean }) {
  const ring = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const chipText = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const site = document.querySelector<HTMLElement>(".site");
    if (!site || (!cursor && !magnetic && !tilt)) return;

    const pointer = { x: -100, y: -100, seen: false };
    const r = { x: -100, y: -100, scale: 1 };
    const c = { x: 0, y: 0, w: 0, h: 0, shown: false, placed: false };
    const magnets = new Map<HTMLElement, Magnet>();
    let tiltEl: HTMLElement | null = null;
    let state = "hidden";
    let label = "";
    let raf = 0;
    let last = performance.now();
    let rescanQueued = false;

    if (cursor) {
      paintHardwareCursor(site);
      site.classList.add("has-cursor");
    }

    const setState = (next: string, nextLabel = "") => {
      if (next !== state && ring.current) ring.current.dataset.state = next;
      state = next;
      if (nextLabel !== label) {
        label = nextLabel;
        if (chipText.current) chipText.current.textContent = nextLabel;
        if (chip.current && nextLabel) {
          // Measure once per label so placement can flip without reading layout every frame.
          c.w = chip.current.offsetWidth;
          c.h = chip.current.offsetHeight;
        }
      }
      const showChip = next === "label";
      if (showChip !== c.shown && chip.current) {
        c.shown = showChip;
        chip.current.dataset.shown = showChip ? "1" : "0";
        if (showChip) c.placed = false;
      }
    };

    /** Works out what is under the pointer: called on pointer moves and after scrolling. */
    const evaluate = (target: Element | null) => {
      if (!target || !(target instanceof Element)) return;
      if (cursor) {
        if (target.closest("iframe")) setState("hidden");
        else if (target.closest(TYPING)) setState("text");
        else {
          const lab = target.closest<HTMLElement>("[data-cursor-label]");
          if (lab?.dataset.cursorLabel) {
            const ext = lab.closest("a")?.target === "_blank";
            setState("label", lab.dataset.cursorLabel + (ext ? " ↗" : " →"));
          } else setState(target.closest(CLICKABLE) ? "hot" : "idle");
        }
      }
      if (magnetic) {
        const m = target.closest<HTMLElement>(MAGNETIC);
        for (const mg of magnets.values()) if (mg.el !== m) mg.on = false;
        if (m && site.contains(m)) {
          const mg = magnets.get(m) ?? { el: m, x: 0, y: 0, tx: 0, ty: 0, on: true };
          mg.on = true;
          magnets.set(m, mg);
        }
      }
      if (tilt) {
        const t = target.closest<HTMLElement>("[data-tilt]");
        if (t !== tiltEl) {
          if (tiltEl) {
            tiltEl.classList.remove("is-tilting");
            ["--rx", "--ry"].forEach((p) => tiltEl!.style.removeProperty(p));
          }
          tiltEl = t;
          tiltEl?.classList.add("is-tilting");
        }
      }
      wake();
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let busy = false;

      if (cursor && ring.current) {
        const k = ease(dt, 0.07);
        r.x += (pointer.x - r.x) * k;
        r.y += (pointer.y - r.y) * k;
        if (Math.abs(pointer.x - r.x) > 0.1 || Math.abs(pointer.y - r.y) > 0.1) busy = true;
        else {
          r.x = pointer.x;
          r.y = pointer.y;
        }
        ring.current.style.transform = `translate3d(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px,0)`;
      }

      if (cursor && chip.current && c.shown) {
        // Beside the pointer, flipped to stay inside the window.
        const gap = 18;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let tx = pointer.x + gap;
        let ty = pointer.y + gap;
        if (tx + c.w > vw - 12) tx = pointer.x - gap - c.w;
        if (ty + c.h > vh - 12) ty = pointer.y - gap - c.h;
        tx = Math.max(12, Math.min(vw - c.w - 12, tx));
        ty = Math.max(12, Math.min(vh - c.h - 12, ty));
        if (!c.placed) {
          c.x = tx;
          c.y = ty;
          c.placed = true;
        }
        const k = ease(dt, 0.05);
        c.x += (tx - c.x) * k;
        c.y += (ty - c.y) * k;
        if (Math.abs(tx - c.x) > 0.1 || Math.abs(ty - c.y) > 0.1) busy = true;
        chip.current.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0)`;
      }

      if (magnetic) {
        const k = ease(dt, 0.12);
        for (const mg of magnets.values()) {
          if (mg.on) {
            const b = mg.el.getBoundingClientRect();
            // The rectangle already includes our own offset; take it out so the pull is stable.
            const cx = b.left + b.width / 2 - mg.x;
            const cy = b.top + b.height / 2 - mg.y;
            const max = Math.min(14, b.width * 0.18);
            mg.tx = Math.max(-max, Math.min(max, (pointer.x - cx) * 0.3));
            mg.ty = Math.max(-max, Math.min(max, (pointer.y - cy) * 0.4));
          } else {
            mg.tx = 0;
            mg.ty = 0;
          }
          mg.x += (mg.tx - mg.x) * k;
          mg.y += (mg.ty - mg.y) * k;
          if (!mg.on && Math.abs(mg.x) < 0.05 && Math.abs(mg.y) < 0.05) {
            mg.el.style.removeProperty("translate");
            magnets.delete(mg.el);
            continue;
          }
          busy = true;
          mg.el.style.translate = `${mg.x.toFixed(2)}px ${mg.y.toFixed(2)}px`;
        }
      }

      if (tilt && tiltEl) {
        const b = tiltEl.getBoundingClientRect();
        const px = (pointer.x - b.left) / b.width;
        const py = (pointer.y - b.top) / b.height;
        tiltEl.style.setProperty("--ry", `${((px - 0.5) * 10).toFixed(2)}deg`);
        tiltEl.style.setProperty("--rx", `${((0.5 - py) * 8).toFixed(2)}deg`);
        tiltEl.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        tiltEl.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      }

      if (busy) wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.seen) {
        // First sighting: start the ring under the pointer instead of flying in from a corner.
        pointer.seen = true;
        r.x = pointer.x;
        r.y = pointer.y;
        evaluate(e.target as Element);
      }
      if (state === "hidden") evaluate(e.target as Element);
      wake();
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "touch") evaluate(e.target as Element);
    };
    // Scrolling moves the page under a still pointer without any pointer events.
    const onScroll = () => {
      if (rescanQueued || !pointer.seen) return;
      rescanQueued = true;
      requestAnimationFrame(() => {
        rescanQueued = false;
        evaluate(document.elementFromPoint(pointer.x, pointer.y));
      });
    };
    const onLeave = () => {
      pointer.seen = false;
      setState("hidden");
      for (const mg of magnets.values()) mg.on = false;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") onLeave();
      else ring.current?.classList.add("is-down");
    };
    const onUp = () => ring.current?.classList.remove("is-down");
    let themeTimer = 0;
    const onTheme = () => {
      if (!cursor) return;
      clearTimeout(themeTimer);
      themeTimer = window.setTimeout(() => paintHardwareCursor(site), 80);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pf:theme", onTheme);
    // The admin preview pushes theme changes and then fires a resize.
    window.addEventListener("resize", onTheme);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(themeTimer);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pf:theme", onTheme);
      window.removeEventListener("resize", onTheme);
      site.classList.remove("has-cursor");
      document.getElementById("pf-cursor-style")?.remove();
      for (const mg of magnets.values()) mg.el.style.removeProperty("translate");
      tiltEl?.classList.remove("is-tilting");
    };
  }, [cursor, magnetic, tilt]);

  if (!cursor) return null;
  return (
    <>
      <div ref={ring} className="cursor-ring" data-state="hidden" aria-hidden="true">
        <span className="cursor-ring-in" />
      </div>
      <div ref={chip} className="cursor-chip" data-shown="0" aria-hidden="true">
        <span ref={chipText} className="cursor-chip-in" />
      </div>
    </>
  );
}
