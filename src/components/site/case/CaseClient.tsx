"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { slideHighlight } from "@/components/site/presence";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="b-code-copy"
      onClick={() => {
        navigator.clipboard?.writeText(code).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Contents list that follows the section in view. */
export function Toc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => slideHighlight(bar.current, list.current?.querySelector<HTMLElement>("a.is-on")), [active, items]);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  return (
    <nav className="cs-toc" aria-label="On this page">
      <p className="cs-toc-title">On this page</p>
      <div className="cs-toc-list" ref={list}>
        <span ref={bar} className="cs-toc-bar" aria-hidden="true" />
        {items.map((i) => (
          <a key={i.id} href={`#${i.id}`} className={i.id === active ? "is-on" : ""} aria-current={i.id === active ? "location" : undefined}>
            {i.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
