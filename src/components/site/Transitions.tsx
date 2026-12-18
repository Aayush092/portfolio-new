"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isHex, readableOn } from "@/lib/color";
import { settleAll } from "./settle";

type Style = "none" | "fade" | "curtain" | "wipe";
type Phase = "idle" | "cover" | "covered" | "reveal";

function prefersReduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function smoothTo(el: HTMLElement) {
  settleAll(); // The target's position is only exact once everything above it is laid out.
  const lenis = (window as unknown as { __lenis?: { start(): void; resize(): void; scrollTo(t: HTMLElement, o?: object): void } }).__lenis;
  if (lenis) {
    lenis.start(); // The open phone menu pauses it, and a paused scroller ignores scrollTo.
    lenis.resize(); // Laying out the rest changed the page's height, and it won't scroll past the old one.
    lenis.scrollTo(el, { offset: -8, duration: 1.4 });
  } else el.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
}

/**
 * Turns internal links into app navigations with a page transition. Two colour layers sweep
 * across, the destination's name rises inside them, the route changes underneath, then the
 * layers lift away. Same-page anchors scroll smoothly instead.
 */
export function Transitions({ style }: { style: Style }) {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [color, setColor] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const target = useRef<string | null>(null);
  const lastPath = useRef(pathname);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback(() => {
    if (safety.current) clearTimeout(safety.current);
    setPhase("idle");
    setColor(null);
    setLabel("");
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download") || a.dataset.native !== undefined) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (/^\/(admin|api|media)(\/|$)/.test(url.pathname)) return;

      const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
      if (samePage) {
        if (!url.hash) return;
        e.preventDefault();
        const id = decodeURIComponent(url.hash.slice(1));
        const el = id === "top" ? document.body : document.getElementById(id);
        if (el) {
          smoothTo(el);
          history.pushState(null, "", url.hash);
        }
        return;
      }

      e.preventDefault();
      const href = url.pathname + url.search + url.hash;
      const motionOff = document.querySelector('.site[data-motion="off"]');
      if (style === "none" || prefersReduced() || motionOff) {
        router.push(href);
        return;
      }
      target.current = href;
      setColor(a.dataset.transitionColor ?? null);
      setLabel(a.dataset.transitionLabel ?? "");
      setPhase("cover");
      startedAt.current = performance.now();
      if (safety.current) clearTimeout(safety.current);
      safety.current = setTimeout(() => {
        if (target.current) router.push(target.current);
        target.current = null;
        setPhase("reveal");
      }, 4000);
    }

    function onPointer(e: PointerEvent) {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href) return;
      try {
        const url = new URL(a.href, window.location.href);
        if (url.origin === window.location.origin && !/^\/(admin|api|media)/.test(url.pathname) && url.pathname !== window.location.pathname) {
          router.prefetch(url.pathname + url.search);
        }
      } catch {}
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerover", onPointer, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerover", onPointer);
    };
  }, [router, style]);

  // Once the new page is in, lift the layers, but give the destination's name a moment on screen.
  useEffect(() => {
    if (pathname === lastPath.current) return;
    if (phase !== "covered" && phase !== "cover" && phase !== "idle") return;
    lastPath.current = pathname;
    if (safety.current) clearTimeout(safety.current);
    if (phase === "idle") return;
    const wait = Math.max(0, (label ? 850 : 480) - (performance.now() - startedAt.current));
    hold.current = setTimeout(() => setPhase("reveal"), phase === "covered" ? wait : wait + 50);
    return () => {
      if (hold.current) clearTimeout(hold.current);
    };
  }, [pathname, phase, label]);

  const onLayerEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return;
    // Cover ends when the top layer lands; reveal ends when the bottom layer has gone.
    const last = phase === "cover" || style === "fade" ? "pt-layer--b" : "pt-layer--a";
    if (!(e.currentTarget as HTMLElement).classList.contains(last)) return;
    if (phase === "cover") {
      setPhase("covered");
      const href = target.current;
      target.current = null;
      if (href) router.push(href);
    } else if (phase === "reveal") {
      finish();
    }
  };

  if (style === "none") return null;
  const fg = color && isHex(color) ? readableOn(color) : undefined;
  return (
    <div
      className={`pt pt--${style}`}
      data-phase={phase}
      style={{ ...(color ? { "--pt-color": color } : {}), ...(fg ? { "--pt-fg": fg } : {}) } as React.CSSProperties}
      aria-hidden="true"
    >
      <div className="pt-layer pt-layer--a" onAnimationEnd={onLayerEnd} />
      <div className="pt-layer pt-layer--b" onAnimationEnd={onLayerEnd} />
      {label && style !== "fade" && <Label text={label} />}
    </div>
  );
}

/** The destination's name, letter by letter, grouped by word so long names wrap between words. */
function Label({ text }: { text: string }) {
  let i = 0;
  return (
    <div className="pt-label display">
      <span className="pt-label-in">
        {text.split(/\s+/).map((word, w) => (
          <span key={w}>
            {w > 0 && " "}
            <span className="pt-w">
              {Array.from(word).map((c, k) => (
                <span key={k} className="pt-l" style={{ "--i": i++ } as React.CSSProperties}>
                  {c}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}
