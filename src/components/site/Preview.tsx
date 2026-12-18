"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Floating bar shown while an editor previews unpublished changes in a normal tab. */
export function PreviewBar() {
  const [embedded, setEmbedded] = useState(true);
  useEffect(() => setEmbedded(window.self !== window.top), []);
  if (embedded) return null;
  return (
    <div className="preview-bar" role="status">
      <span className="preview-dot" aria-hidden="true" />
      <span>Previewing unpublished changes</span>
      <a href="/admin" data-native="">
        Back to admin
      </a>
      <form action="/api/preview/exit" method="post">
        <button type="submit">Exit preview</button>
      </form>
    </div>
  );
}

type BridgeMessage =
  | { type: "pf:theme"; css: string; fontsHref: string | null; attrs: Record<string, string> }
  | { type: "pf:refresh" }
  | { type: "pf:scroll"; anchor: string };

/** Lets the admin theme editor restyle this page live while it sits in a preview frame. */
export function PreviewBridge() {
  const router = useRouter();

  useEffect(() => {
    if (window.self === window.top) return;
    function onMessage(e: MessageEvent<BridgeMessage>) {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== "object") return;
      const msg = e.data;
      if (msg.type === "pf:theme") {
        let style = document.getElementById("pf-live-theme") as HTMLStyleElement | null;
        if (!style) {
          style = document.createElement("style");
          style.id = "pf-live-theme";
          document.body.appendChild(style);
        }
        style.textContent = msg.css;
        // The live copy replaces the saved theme entirely, so saved dark-mode rules can't leak through.
        const saved = document.getElementById("pf-theme") as HTMLStyleElement | null;
        if (saved && msg.css) saved.media = "not all";
        if (msg.fontsHref) {
          let link = document.getElementById("pf-live-fonts") as HTMLLinkElement | null;
          if (!link) {
            link = document.createElement("link");
            link.id = "pf-live-fonts";
            link.rel = "stylesheet";
            document.head.appendChild(link);
          }
          if (link.href !== msg.fontsHref) link.href = msg.fontsHref;
        }
        const site = document.querySelector<HTMLElement>(".site");
        if (site) for (const [k, v] of Object.entries(msg.attrs)) site.dataset[k] = v;
        if (msg.attrs.mode === "light" || msg.attrs.mode === "dark") document.documentElement.dataset.theme = msg.attrs.mode;
        window.dispatchEvent(new Event("resize"));
        if (msg.css) setTimeout(() => window.dispatchEvent(new Event("pf:refit")), 60);
      } else if (msg.type === "pf:refresh") {
        router.refresh();
      } else if (msg.type === "pf:scroll") {
        const el = document.getElementById(msg.anchor);
        const lenis = (window as unknown as { __lenis?: { scrollTo(t: HTMLElement, o?: object): void } }).__lenis;
        if (el && lenis) lenis.scrollTo(el, { offset: -8 });
        else el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "pf:ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
