"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Cursor } from "./Cursor";

type Cfg = {
  motion: "off" | "subtle" | "expressive";
  reveal: string;
  smooth: boolean;
  cursor: boolean;
  magnetic: boolean;
  parallax: boolean;
};

type LenisLike = { stop(): void; start(): void; destroy(): void; resize(): void; scrollTo(target: number | HTMLElement, opts?: object): void };

function readCfg(site: HTMLElement): Cfg {
  const d = site.dataset;
  return {
    motion: (d.motion as Cfg["motion"]) ?? "subtle",
    reveal: d.revealStyle ?? "none",
    smooth: d.smooth === "on",
    cursor: d.cursor === "on",
    magnetic: d.magnetic === "on",
    parallax: d.parallax === "on",
  };
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Sets a style property only when its value changes, so idle frames cause no style work. */
function put(el: HTMLElement, prop: string, value: string, cache: WeakMap<HTMLElement, Record<string, string>>) {
  let seen = cache.get(el);
  if (!seen) cache.set(el, (seen = {}));
  if (seen[prop] === value) return;
  seen[prop] = value;
  if (prop === "transform") el.style.transform = value;
  else el.style.setProperty(prop, value);
}

/**
 * Everything that moves with scroll: section reveals, smooth scrolling, hero parallax, panel
 * depth, reading progress and the marquee. The cursor, magnetic buttons and tilt live in
 * Cursor.tsx. Settings come from data attributes on `.site`, so the admin preview can change
 * them live.
 */
export function MotionLayer() {
  const pathname = usePathname();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [reduced, setReduced] = useState(false);
  const [finePointer, setFinePointer] = useState(false);
  const lenis = useRef<LenisLike | null>(null);

  useEffect(() => {
    const site = document.querySelector<HTMLElement>(".site");
    if (!site) return;
    site.dataset.motionReady = "1";
    const update = () => setCfg(readCfg(site));
    update();
    const mo = new MutationObserver(update);
    mo.observe(site, { attributes: true, attributeFilter: ["data-motion", "data-reveal-style", "data-smooth", "data-cursor", "data-magnetic", "data-parallax"] });
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => {
      setReduced(rm.matches);
      setFinePointer(fine.matches);
    };
    sync();
    rm.addEventListener("change", sync);
    fine.addEventListener("change", sync);
    return () => {
      mo.disconnect();
      rm.removeEventListener("change", sync);
      fine.removeEventListener("change", sync);
    };
  }, []);

  const active = !!cfg && cfg.motion !== "off" && !reduced;

  /* ---------- Reveals ---------- */
  useEffect(() => {
    if (!cfg) return;
    const pending = () => Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)"));
    if (cfg.reveal === "none" || !active) {
      pending().forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    let queued = 0;
    const scan = () => {
      queued = 0;
      for (const el of pending()) {
        if (el.getBoundingClientRect().bottom < 0) el.classList.add("is-in");
        else io.observe(el);
      }
    };
    scan();
    const mo = new MutationObserver(() => {
      if (!queued) queued = requestAnimationFrame(scan);
    });
    mo.observe(document.querySelector(".site") ?? document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      if (queued) cancelAnimationFrame(queued);
    };
  }, [cfg, active, pathname]);

  /* ---------- Smooth scrolling ---------- */
  useEffect(() => {
    if (!cfg?.smooth || !active) return;
    let cancelled = false;
    import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const l = new Lenis({
        autoRaf: true,
        lerp: 0.1,
        smoothWheel: true,
        prevent: (node: HTMLElement) => !!node.closest?.("[data-lenis-prevent], .cmd-backdrop, .mobile-menu"),
      }) as unknown as LenisLike;
      lenis.current = l;
      (window as unknown as { __lenis?: LenisLike }).__lenis = l;
    });
    const lock = (e: Event) => {
      const l = lenis.current;
      if (!l) return;
      if ((e as CustomEvent<boolean>).detail) l.stop();
      else l.start();
    };
    window.addEventListener("pf:scroll-lock", lock);
    return () => {
      cancelled = true;
      window.removeEventListener("pf:scroll-lock", lock);
      lenis.current?.destroy();
      lenis.current = null;
      delete (window as unknown as { __lenis?: LenisLike }).__lenis;
    };
  }, [cfg?.smooth, active]);

  useEffect(() => {
    const l = lenis.current;
    if (!l) return;
    requestAnimationFrame(() => {
      l.resize();
      l.scrollTo(window.scrollY, { immediate: true, force: true });
    });
  }, [pathname]);

  /* ---------- Scroll-linked values and marquees ---------- */
  useEffect(() => {
    if (!cfg) return;
    const root = document.documentElement;
    const site = document.querySelector<HTMLElement>(".site");
    if (!site) return;
    const written = new WeakMap<HTMLElement, Record<string, string>>();
    const tracks = new Map<HTMLElement, { x: number; f: number }>();
    const parallax = active && cfg.parallax;

    // Elements are looked up once and again only when the page changes, not every frame.
    let hero: HTMLElement | null = null;
    let panels: HTMLElement[] = [];
    let mqs: { el: HTMLElement; track: HTMLElement | null; group: HTMLElement | null; w: number }[] = [];
    let progress: HTMLElement | null = null;
    const ro = new ResizeObserver(() => mqs.forEach((m) => (m.w = m.group?.offsetWidth ?? 0)));
    const collect = () => {
      hero = parallax ? site.querySelector<HTMLElement>(".hero") : null;
      panels = parallax ? Array.from(site.querySelectorAll<HTMLElement>(".panel")) : [];
      progress = site.querySelector<HTMLElement>(".read-progress");
      ro.disconnect();
      mqs = active
        ? Array.from(site.querySelectorAll<HTMLElement>(".mq")).map((el) => {
            const group = el.querySelector<HTMLElement>(".mq-group");
            if (group) ro.observe(group);
            return { el, track: el.querySelector<HTMLElement>(".mq-track"), group, w: group?.offsetWidth ?? 0 };
          })
        : [];
    };
    collect();
    let recollect = 0;
    const mo = new MutationObserver(() => {
      if (!recollect) recollect = requestAnimationFrame(() => ((recollect = 0), collect()));
    });
    mo.observe(site, { childList: true, subtree: true });

    let raf = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vel = 0;

    const frame = (t: number) => {
      const dt = Math.min(64, t - lastT) / 1000;
      lastT = t;
      const y = window.scrollY;
      const vh = window.innerHeight;
      const v = dt > 0 ? (y - lastY) / dt : 0;
      lastY = y;
      vel += (v - vel) * (1 - Math.exp(-dt / 0.12));
      if (Math.abs(vel) < 1) vel = 0;

      // Read layout first, then write, so each frame lays out at most once.
      const heroH = hero?.offsetHeight ?? 1;
      const tops = panels.map((p) => p.getBoundingClientRect().top);
      const docH = progress ? root.scrollHeight - vh : 0;

      if (progress) put(progress, "--sp", docH > 0 ? clamp(y / docH).toFixed(4) : "0", written);
      if (hero) put(hero, "--hp", clamp(y / heroH).toFixed(3), written);
      panels.forEach((p, i) => put(p, "--d", i < panels.length - 1 ? clamp(1 - tops[i + 1] / vh).toFixed(3) : "0", written));

      const sv = clamp(vel / 2600, -1, 1).toFixed(2);
      for (const m of mqs) {
        if (!m.track || !m.w) continue;
        let s = tracks.get(m.el);
        if (!s) tracks.set(m.el, (s = { x: Number(m.el.dataset.dir) > 0 ? -m.w : 0, f: 1 }));
        const boost = m.el.dataset.boost === "1" && cfg.motion === "expressive";
        const target = boost && Math.abs(vel) > 30 ? Math.sign(vel) : 1;
        s.f += (target - s.f) * (1 - Math.exp(-dt / 0.25));
        const speed = Number(m.el.dataset.speed || 60) * (cfg.motion === "subtle" ? 0.6 : 1) + (boost ? Math.abs(vel) * 0.3 : 0);
        s.x += Number(m.el.dataset.dir || -1) * s.f * speed * dt;
        while (s.x <= -m.w) s.x += m.w;
        while (s.x > 0) s.x -= m.w;
        put(m.track, "transform", `translate3d(${s.x.toFixed(1)}px,0,0)`, written);
        if (boost) put(m.el, "--sv", sv, written);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      if (recollect) cancelAnimationFrame(recollect);
      mo.disconnect();
      ro.disconnect();
      site.querySelectorAll<HTMLElement>(".mq-track").forEach((t) => (t.style.transform = ""));
      site.querySelectorAll<HTMLElement>(".mq").forEach((m) => m.style.removeProperty("--sv"));
      site.querySelectorAll<HTMLElement>(".hero").forEach((h) => h.style.removeProperty("--hp"));
      site.querySelectorAll<HTMLElement>(".panel").forEach((p) => p.style.removeProperty("--d"));
    };
  }, [cfg, active, pathname]);

  if (!cfg) return null;
  return <Cursor cursor={cfg.cursor && active && finePointer} magnetic={cfg.magnetic && active && finePointer} tilt={active && finePointer} />;
}
