"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { currentMode, onSystemChange, setChoice, storedChoice, type Choice, type Mode } from "./theme-client";

/**
 * Click to flip light and dark. Right-click or long-press opens Light / Dark / System,
 * so visitors can hand the decision back to their device.
 */
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [choice, setChoiceState] = useState<Choice>("system");
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMode(currentMode());
    setChoiceState(storedChoice());
    const on = (e: Event) => {
      setMode((e as CustomEvent<Mode>).detail);
      setChoiceState(storedChoice());
    };
    window.addEventListener("pf:theme", on);
    const off = onSystemChange(() => {
      if (storedChoice() === "system") setMode(currentMode());
    });
    return () => {
      window.removeEventListener("pf:theme", on);
      off();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const origin = () => {
    const r = btn.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined;
  };
  const pick = (c: Choice) => {
    setMode(setChoice(c, origin()));
    setChoiceState(c);
    setOpen(false);
  };
  const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <div className="theme-wrap" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className="nav-icon"
        aria-label={label}
        data-tip={mode === "dark" ? "Light mode" : "Dark mode"}
        data-tip-note={open ? undefined : "Right-click for more options"}
        onClick={() => {
          if (open) return;
          pick(currentMode() === "dark" ? "light" : "dark");
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") press.current = setTimeout(() => setOpen(true), 480);
        }}
        onPointerUp={() => press.current && clearTimeout(press.current)}
        onPointerLeave={() => press.current && clearTimeout(press.current)}
      >
        <span className="nav-icon-swap" data-mode={mode ?? "light"}>
          <Icon name="sun" size={18} />
          <Icon name="moon" size={18} />
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="theme-menu"
            role="menu"
            aria-label="Appearance"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
          >
            {(
              [
                ["light", "Light", "sun"],
                ["dark", "Dark", "moon"],
                ["system", "Match device", "monitor"],
              ] as const
            ).map(([c, text, icon]) => (
              <button key={c} type="button" role="menuitemradio" aria-checked={choice === c} onClick={() => pick(c)}>
                <Icon name={icon} size={16} />
                {text}
                {choice === c && <Icon name="check" size={14} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
