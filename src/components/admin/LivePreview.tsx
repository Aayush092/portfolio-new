"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import type { ThemeTokens } from "@/lib/site/schema";
import { themeCss, themeFontsHref } from "@/lib/theme/css";
import { Segmented } from "./ui";

const DEVICES = { desktop: 1440, tablet: 834, phone: 390 } as const;
type Device = keyof typeof DEVICES;

function attrsFor(t: ThemeTokens, mode: "light" | "dark") {
  return {
    motion: t.motion.level,
    revealStyle: t.motion.level === "off" ? "none" : t.motion.reveal,
    smooth: t.motion.smoothScroll ? "on" : "off",
    cursor: t.motion.cursor ? "on" : "off",
    magnetic: t.motion.magnetic ? "on" : "off",
    parallax: t.motion.parallax ? "on" : "off",
    grain: t.effects.grain ? "on" : "off",
    wdth: t.fonts.display.wdth ? "on" : "off",
    selection: t.effects.accentSelection ? "accent" : "default",
    underline: t.effects.underline,
    mode,
  };
}

/**
 * The site in a frame, showing unpublished changes. Theme edits are pushed in
 * instantly; structural edits reload the frame when `reloadKey` changes.
 */
export function LivePreview({
  theme,
  pages,
  reloadKey = 0,
  scrollTo,
  initialMode,
}: {
  theme?: ThemeTokens;
  pages: { label: string; path: string }[];
  reloadKey?: number;
  scrollTo?: { anchor: string; n: number } | null;
  initialMode?: "light" | "dark";
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [mode, setMode] = useState<"light" | "dark">(initialMode ?? (theme?.mode === "dark" ? "dark" : "light"));
  const [path, setPath] = useState(pages[0]?.path ?? "/");
  const [size, setSize] = useState({ w: 900, h: 700 });
  const [loading, setLoading] = useState(true);
  const ready = useRef(false);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth - 40, h: el.clientHeight - 40 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const push = useCallback(() => {
    const win = frame.current?.contentWindow;
    if (!win || !ready.current) return;
    if (theme) {
      const live = { ...theme, allowToggle: true };
      win.postMessage({ type: "pf:theme", css: themeCss(live), fontsHref: themeFontsHref(live), attrs: attrsFor(live, mode) }, window.location.origin);
    } else {
      win.postMessage({ type: "pf:theme", css: "", fontsHref: null, attrs: { mode } }, window.location.origin);
    }
  }, [theme, mode]);

  useEffect(() => {
    const raf = requestAnimationFrame(push);
    return () => cancelAnimationFrame(raf);
  }, [push]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "pf:ready") {
        ready.current = true;
        setLoading(false);
        push();
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [push]);

  useEffect(() => {
    if (!reloadKey) return;
    ready.current = false;
    setLoading(true);
    frame.current?.contentWindow?.location.reload();
  }, [reloadKey]);

  useEffect(() => {
    if (scrollTo && ready.current) frame.current?.contentWindow?.postMessage({ type: "pf:scroll", anchor: scrollTo.anchor }, window.location.origin);
  }, [scrollTo]);

  const deviceW = DEVICES[device];
  const scale = Math.min(1, size.w / deviceW);
  const frameH = Math.max(400, (size.h - 30) / scale);

  return (
    <div className="lp">
      <div className="lp-bar">
        <Segmented
          label="Device"
          value={device}
          onChange={setDevice}
          options={[
            { value: "desktop", label: <span className="sr-only">Desktop</span>, icon: "monitor" },
            { value: "tablet", label: <span className="sr-only">Tablet</span>, icon: "tablet" },
            { value: "phone", label: <span className="sr-only">Phone</span>, icon: "phone" },
          ]}
        />
        <Segmented
          label="Colour mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "light", label: <span className="sr-only">Light</span>, icon: "sun" },
            { value: "dark", label: <span className="sr-only">Dark</span>, icon: "moon" },
          ]}
        />
        {pages.length > 1 && (
          <select
            className="in"
            style={{ width: "auto", height: 34, marginLeft: "auto" }}
            aria-label="Page to preview"
            value={path}
            onChange={(e) => {
              setPath(e.target.value);
              ready.current = false;
              setLoading(true);
            }}
          >
            {pages.map((p) => (
              <option key={p.path} value={p.path}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <a className="b b--ghost b--sm b--icon" href={`/api/preview?path=${encodeURIComponent(path)}`} target="_blank" rel="noopener noreferrer" title="Open preview in a new tab" style={pages.length > 1 ? undefined : { marginLeft: "auto" }}>
          <Icon name="external" size={15} />
        </a>
      </div>
      <div className="lp-stage" ref={stage}>
        <div className="lp-frame" style={{ width: deviceW, height: frameH + 30, transform: `scale(${scale})` }}>
          <div className="lp-chrome">
            <i />
            <i />
            <i />
            <span>{path === "/" ? "Home" : path}</span>
          </div>
          <iframe
            ref={frame}
            key={path}
            src={`/api/preview?path=${encodeURIComponent(path)}`}
            title="Site preview"
            style={{ height: frameH }}
            onLoad={() => {
              setTimeout(() => setLoading(false), 600);
            }}
          />
          {loading && (
            <div className="lp-loading">
              <span className="row">
                <span className="b-spin" /> Loading preview
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
