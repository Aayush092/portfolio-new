"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { setChoice } from "./theme-client";

export type CommandItem = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  meta?: string;
  href?: string;
  action?: "copy-email" | "theme-light" | "theme-dark" | "theme-system";
  icon: IconName | "swatch";
  color?: string;
  external?: boolean;
  download?: boolean;
};

function score(item: CommandItem, q: string) {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  const hay = `${label} ${item.hint ?? ""} ${item.group} ${item.meta ?? ""}`.toLowerCase();
  if (label.startsWith(q)) return 3;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 2;
  return hay.includes(q) ? 1 : 0;
}

function Palette({
  items,
  email,
  inline,
  autoFocus,
  onClose,
}: {
  items: CommandItem[];
  email: string;
  inline?: boolean;
  autoFocus?: boolean;
  onClose?: () => void;
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .map((it, i) => ({ it, s: score(it, q), i }))
      .filter((r) => r.s > 0)
      .sort((a, b) => (q ? b.s - a.s || a.i - b.i : a.i - b.i))
      .map((r) => r.it);
  }, [items, query]);

  const groups = useMemo(() => {
    const out: { name: string; items: { item: CommandItem; index: number }[] }[] = [];
    results.forEach((item, index) => {
      let g = out.find((x) => x.name === item.group);
      if (!g) out.push((g = { name: item.group, items: [] }));
      g.items.push({ item, index });
    });
    return out;
  }, [results]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = useCallback(
    (item: CommandItem, el?: HTMLElement | null) => {
      if (item.action === "copy-email") {
        navigator.clipboard?.writeText(email).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
        return;
      }
      if (item.action?.startsWith("theme-")) {
        setChoice(item.action.slice(6) as "light" | "dark" | "system");
        onClose?.();
        return;
      }
      if (el) el.click();
      onClose?.();
    },
    [email, onClose],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = results.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (n ? (a + 1) % n : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (n ? (a - 1 + n) % n : 0));
    } else if (e.key === "Home") {
      setActive(0);
    } else if (e.key === "End") {
      setActive(Math.max(0, n - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[active];
      if (item) run(item, listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`));
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      else onClose?.();
    }
  };

  return (
    <div className={`cmd ${inline ? "cmd--inline" : ""}`} onKeyDown={onKeyDown}>
      <div className="cmd-input">
        <Icon name="search" size={18} />
        <label className="sr-only" htmlFor={`${uid}-q`}>
          Search work, pages and actions
        </label>
        <input
          id={`${uid}-q`}
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search work, pages and actions"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={results[active] ? `${uid}-opt-${active}` : undefined}
        />
        <kbd>esc</kbd>
      </div>
      <div className="cmd-list" ref={listRef} id={`${uid}-list`} role="listbox" aria-label="Results" data-lenis-prevent="">
        {groups.map((g) => (
          <div className="cmd-group" key={g.name} role="presentation">
            <p className="cmd-group-label">{g.name}</p>
            {g.items.map(({ item, index }) => {
              const isActive = index === active;
              const content = (
                <>
                  {isActive && <motion.span layoutId={`${uid}-hl`} className="cmd-hl" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
                  <span className="cmd-ico">
                    {item.icon === "swatch" ? (
                      <span className="cmd-swatch" style={{ background: item.color }} />
                    ) : (
                      <Icon name={item.action === "copy-email" && copied ? "check" : item.icon} size={16} />
                    )}
                  </span>
                  <span className="cmd-label">{item.action === "copy-email" && copied ? "Copied to clipboard" : item.label}</span>
                  {item.hint && <span className="cmd-hint">{item.hint}</span>}
                  {item.meta && <span className="cmd-meta">{item.meta}</span>}
                </>
              );
              const common = {
                id: `${uid}-opt-${index}`,
                role: "option",
                "aria-selected": isActive,
                "data-index": index,
                className: `cmd-item ${isActive ? "is-active" : ""}`,
                onMouseMove: () => !isActive && setActive(index),
              } as const;
              return item.href ? (
                <a
                  key={item.id}
                  {...common}
                  href={item.href}
                  tabIndex={-1}
                  data-transition-color={item.color}
                  {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  {...(item.download ? { download: "" } : {})}
                  onClick={() => onClose?.()}
                >
                  {content}
                </a>
              ) : (
                <button key={item.id} {...common} type="button" tabIndex={-1} onClick={() => run(item)}>
                  {content}
                </button>
              );
            })}
          </div>
        ))}
        {!results.length && <p className="cmd-empty">Nothing matches “{query}”. Try a project name, “about” or “email”.</p>}
      </div>
      <div className="cmd-foot" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>↵</kbd> open
        </span>
        <span>
          <kbd>esc</kbd> {inline ? "clear" : "close"}
        </span>
      </div>
    </div>
  );
}

/** The ⌘K menu. Opens from the keyboard shortcut or any element that dispatches `pf:command`. */
export function CommandMenu({ items, email }: { items: CommandItem[]; email: string }) {
  const [open, setOpen] = useState(false);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pf:command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pf:command", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      lastFocus.current = document.activeElement as HTMLElement;
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      lastFocus.current?.focus?.();
    }
    window.dispatchEvent(new CustomEvent("pf:scroll-lock", { detail: open }));
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            className="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            initial={{ opacity: 0, y: 16, scale: 0.97, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: 8, scale: 0.98, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            <Palette items={items} email={email} autoFocus onClose={() => setOpen(false)} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function InlineCommand({ items, email }: { items: CommandItem[]; email: string }) {
  return <Palette items={items} email={email} inline />;
}

export function CommandButton({ label = "Search" }: { label?: string }) {
  return (
    <button type="button" className="nav-cmd" onClick={() => window.dispatchEvent(new Event("pf:command"))} aria-label="Open search (Command K)">
      <Icon name="search" size={16} />
      <span className="nav-cmd-label">{label}</span>
      <kbd>⌘K</kbd>
    </button>
  );
}
