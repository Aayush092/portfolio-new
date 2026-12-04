"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";

type Toast = { id: number; tone: "ok" | "error" | "info"; title: string; body?: string };
type Api = { ok: (title: string, body?: string) => void; error: (title: string, body?: string) => void; info: (title: string, body?: string) => void };

const Ctx = createContext<Api | null>(null);

export function useToast() {
  const api = useContext(Ctx);
  if (!api) throw new Error("useToast must be used inside <Toaster>");
  return api;
}

let seq = 0;

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((tone: Toast["tone"], title: string, body?: string) => {
    const id = ++seq;
    setToasts((t) => [...t.slice(-3), { id, tone, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 7000 : 3800);
  }, []);
  const api: Api = {
    ok: (t, b) => push("ok", t, b),
    error: (t, b) => push("error", t, b),
    info: (t, b) => push("info", t, b),
  };
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              className={`toast toast--${t.tone}`}
              role={t.tone === "error" ? "alert" : "status"}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 500, damping: 36 }}
            >
              <span className="toast-ico">
                <Icon name={t.tone === "ok" ? "check" : t.tone === "error" ? "alert" : "info"} size={13} strokeWidth={2.4} />
              </span>
              <div>
                <strong>{t.title}</strong>
                {t.body && <p>{t.body}</p>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
