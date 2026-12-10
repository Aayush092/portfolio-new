"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";

type Action = { label: string; run: () => void };
type Toast = { id: number; tone: "ok" | "error" | "info"; title: string; body?: string; action?: Action };
type Api = { ok: (title: string, body?: string, action?: Action) => void; error: (title: string, body?: string) => void; info: (title: string, body?: string, action?: Action) => void };

const Ctx = createContext<Api | null>(null);

export function useToast() {
  const api = useContext(Ctx);
  if (!api) throw new Error("useToast must be used inside <Toaster>");
  return api;
}

let seq = 0;

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (tone: Toast["tone"], title: string, body?: string, action?: Action) => {
      const id = ++seq;
      setToasts((t) => [...t.slice(-3), { id, tone, title, body, action }]);
      // Toasts with an action (such as Undo) stay long enough to reach it.
      setTimeout(() => dismiss(id), action ? 10000 : tone === "error" ? 7000 : 3800);
    },
    [dismiss],
  );
  const api: Api = {
    ok: (t, b, a) => push("ok", t, b, a),
    error: (t, b) => push("error", t, b),
    info: (t, b, a) => push("info", t, b, a),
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
              {t.action && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    dismiss(t.id);
                    t.action?.run();
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
