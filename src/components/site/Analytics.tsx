"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Where the visit started, used once for the first page view: referrer and campaign tags.
let entry: { referrer: string | null; utm?: { source?: string; campaign?: string } } | null = null;
let entryUsed = false;
// The view being tracked. A remount within a moment for the same page (React's development
// double-mount, a fast re-render) keeps the same view instead of counting a second one.
let current: { path: string; viewId: string; at: number } | null = null;

function send(body: object) {
  const json = JSON.stringify(body);
  try {
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([json], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body: json, keepalive: true, headers: { "content-type": "application/json" } });
  } catch {}
}

function newViewId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 14)}`;
  }
}

/**
 * Anonymous analytics: one view per navigation, how far down the page it was read and for how
 * long (sent once when the visitor leaves or navigates), and clicks that show intent: email,
 * links to other sites and downloads. No cookies, no third parties, nothing stored in the browser.
 */
export function Analytics({ respectDoNotTrack }: { respectDoNotTrack: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (window.self !== window.top) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (respectDoNotTrack && (nav.doNotTrack === "1" || nav.globalPrivacyControl)) return;

    if (!entry) {
      const q = new URLSearchParams(window.location.search);
      const source = q.get("utm_source") || q.get("ref") || undefined;
      const campaign = q.get("utm_campaign") || undefined;
      entry = { referrer: document.referrer || null, utm: source || campaign ? { source, campaign } : undefined };
    }
    const reuse = current && current.path === pathname && Date.now() - current.at < 1500;
    const viewId = reuse && current ? current.viewId : newViewId();
    if (!reuse) {
      const first = !entryUsed;
      entryUsed = true;
      current = { path: pathname, viewId, at: Date.now() };
      send({ type: "view", path: pathname, viewId, referrer: first ? entry.referrer : null, utm: first ? entry.utm : undefined });
    }

    // Engagement: the furthest point reached and the time the tab was actually visible.
    let depth = 0;
    let visibleMs = 0;
    let since = document.visibilityState === "visible" ? performance.now() : 0;
    let reported = false;
    const measure = () => {
      // Share of the page that has been on screen: a page that fits the window counts as fully read.
      const h = document.documentElement.scrollHeight;
      const d = h <= 0 ? 100 : Math.round(((window.scrollY + window.innerHeight) / h) * 100);
      if (d > depth) depth = Math.min(100, d);
    };
    const report = () => {
      if (reported) return;
      if (since) visibleMs += performance.now() - since;
      since = 0;
      measure();
      reported = true;
      send({ type: "engage", path: pathname, viewId, depth, seconds: Math.round(visibleMs / 1000) });
    };
    let ticking = 0;
    const onScroll = () => {
      if (!ticking) ticking = requestAnimationFrame(() => ((ticking = 0), measure()));
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (since) visibleMs += performance.now() - since;
        since = 0;
        // Leaving or switching tabs: report now, as the page may never come back.
        report();
        reported = false;
      } else {
        since = performance.now();
      }
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href) return;
      if (a.protocol === "mailto:") return send({ type: "event", name: "email", path: pathname });
      if (a.hasAttribute("download")) return send({ type: "event", name: "download", path: pathname, target: a.pathname.split("/").pop() });
      if (/^https?:$/.test(a.protocol) && a.host !== window.location.host) send({ type: "event", name: "outbound", path: pathname, target: a.host.replace(/^www\./, "") });
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", report);
    document.addEventListener("click", onClick, true);
    return () => {
      report();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", report);
      document.removeEventListener("click", onClick, true);
      if (ticking) cancelAnimationFrame(ticking);
    };
  }, [pathname, respectDoNotTrack]);

  return null;
}
