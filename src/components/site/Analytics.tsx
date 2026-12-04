"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

let firstView = true;

/** Sends one anonymous page view per navigation. No cookies, no third parties. */
export function Analytics({ respectDoNotTrack }: { respectDoNotTrack: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (window.self !== window.top) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (respectDoNotTrack && (nav.doNotTrack === "1" || nav.globalPrivacyControl)) return;
    const referrer = firstView ? document.referrer || null : null;
    firstView = false;
    const body = JSON.stringify({ path: pathname, referrer });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    } catch {}
  }, [pathname, respectDoNotTrack]);

  return null;
}
