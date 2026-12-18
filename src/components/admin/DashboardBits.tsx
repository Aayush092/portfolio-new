"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveSitePart } from "@/app/admin/actions/site";
import type { Profile } from "@/lib/site/schema";
import { useToast } from "./Toaster";
import { Segmented } from "./ui";

/** The live site, shrunk to fit its card. */
export function SitePreview({ src = "/", width = 1440, height = 1100 }: { src?: string; width?: number; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  const [loaded, setLoaded] = useState(false);
  // The thumbnail is a whole second website, so it starts only once the dashboard itself is idle.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!("requestIdleCallback" in window)) {
      const t = setTimeout(() => setReady(true), 600);
      return () => clearTimeout(t);
    }
    const id = requestIdleCallback(() => setReady(true), { timeout: 2000 });
    return () => cancelIdleCallback(id);
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div className="site-card-preview" ref={box}>
      <div className="frame-scale" style={{ transform: `scale(${scale})`, width, height, opacity: loaded ? 1 : 0, transition: "opacity .5s" }}>
        {ready && <iframe src={src} title="Live site preview" tabIndex={-1} data-still="" onLoad={() => setLoaded(true)} />}
      </div>
    </div>
  );
}

export function AvailabilitySwitch({ profile }: { profile: Profile }) {
  const [status, setStatus] = useState(profile.availability.status);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <div className="stack" style={{ gap: 8 }}>
      <Segmented
        label="Availability"
        value={status}
        onChange={(v) => {
          setStatus(v);
          start(async () => {
            const r = await saveSitePart("profile", { ...profile, availability: { ...profile.availability, status: v } });
            if (!r.ok) {
              setStatus(profile.availability.status);
              return toast.error("Couldn't update availability", r.error);
            }
            toast.ok("Availability updated", "Publish to show it on the site.");
            router.refresh();
          });
        }}
        options={[
          { value: "open", label: "Open" },
          { value: "limited", label: "Limited" },
          { value: "closed", label: "Closed" },
        ]}
      />
      <p className="muted small" aria-live="polite">
        {pending ? "Saving…" : profile.availability.label || "No availability message set."}
      </p>
    </div>
  );
}
