"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "@/components/Icon";
import { ModKey } from "@/components/ModKey";
import { contrastGrade, isHex } from "@/lib/color";

/* ---------- Buttons ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "accent" | "ghost" | "danger" | "danger-ghost";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  iconOnly?: boolean;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = "default", size = "md", icon, iconOnly, loading, className = "", children, disabled, type = "button", ...rest },
  ref,
) {
  const cls = ["b", variant !== "default" && `b--${variant}`, size !== "md" && `b--${size}`, iconOnly && "b--icon", className].filter(Boolean).join(" ");
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} {...rest}>
      {loading ? <span className="b-spin" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === "sm" ? 15 : 16} /> : null}
      {iconOnly ? <span className="sr-only">{children}</span> : children}
    </button>
  );
});

export function LinkButton({ href, variant = "default", size = "md", icon, children, external, ...rest }: { href: string; variant?: BtnProps["variant"]; size?: BtnProps["size"]; icon?: IconName; children: ReactNode; external?: boolean; title?: string }) {
  const cls = ["b", variant !== "default" && `b--${variant}`, size !== "md" && `b--${size}`].filter(Boolean).join(" ");
  return (
    <a className={cls} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest}>
      {icon && <Icon name={icon} size={size === "sm" ? 15 : 16} />}
      {children}
    </a>
  );
}

/* ---------- Fields ---------- */
export function Field({
  label,
  hint,
  error,
  optional,
  count,
  max,
  children,
  htmlFor,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  count?: number;
  max?: number;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="f">
      <label className="f-label" htmlFor={htmlFor}>
        <span>
          {label} {optional && <span className="opt">Optional</span>}
        </span>
        {max !== undefined && count !== undefined && <span className={`f-count ${count > max ? "is-over" : ""}`}>{`${count}/${max}`}</span>}
      </label>
      {children}
      {error ? (
        <p className="f-err" role="alert">
          <Icon name="alert" size={13} /> {error}
        </p>
      ) : hint ? (
        <p className="f-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...rest }, ref) {
  return <input ref={ref} className={`in ${className}`} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { autoGrow?: boolean }>(function Textarea(
  { className = "", autoGrow = true, onInput, ...rest },
  ref,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el || !autoGrow) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  useEffect(() => grow(inner.current));
  return (
    <textarea
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={`in ${className}`}
      onInput={(e) => {
        grow(e.currentTarget);
        onInput?.(e);
      }}
      {...rest}
    />
  );
});

export function Select({ options, className = "", ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <select className={`in ${className}`} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      <motion.span className="switch-knob" layout transition={{ type: "spring", stiffness: 700, damping: 40 }} style={{ marginLeft: checked ? 14 : 0 }} />
    </button>
  );
}

export function ToggleRow({ title, hint, checked, onChange, disabled }: { title: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="toggle-row">
      <div>
        <strong>{title}</strong>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  full,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; icon?: IconName }[];
  full?: boolean;
  label: string;
}) {
  const id = useId();
  return (
    <div className={`seg ${full ? "seg--full" : ""}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={`${id}-hl`} className="seg-hl" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
          {o.icon && <Icon name={o.icon} size={15} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Range({ value, onChange, min, max, step = 1, format, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string; label: string }) {
  return (
    <div className="range">
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{format ? format(value) : value}</output>
    </div>
  );
}

export function ColorField({ value, onChange, label, swatches, against }: { value: string; onChange: (v: string) => void; label: string; swatches?: string[]; against?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const grade = against && isHex(value) && isHex(against) ? contrastGrade(value, against) : null;
  return (
    <div>
      <div className="color">
        <label className="color-swatch" style={{ background: isHex(value) ? value : "transparent" }}>
          <span className="sr-only">{label}</span>
          <input type="color" value={isHex(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        </label>
        <input
          className="in"
          value={text}
          aria-label={`${label} hex value`}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
            setText(v);
            if (isHex(v)) onChange(v.toUpperCase());
          }}
          onBlur={() => setText(value)}
        />
        {grade && (
          <span className={`badge ${grade.grade === "Fail" ? "badge--danger" : grade.grade === "Large" ? "badge--warn" : "badge--ok"}`} title="Contrast against its background">
            {grade.ratio.toFixed(1)} {grade.grade}
          </span>
        )}
      </div>
      {swatches && swatches.length > 0 && (
        <div className="swatches" style={{ marginTop: 8 }}>
          {swatches.map((s) => (
            <button key={s} type="button" style={{ background: s }} aria-label={`Use ${s}`} title={s} onClick={() => onChange(s)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; icon?: IconName; badge?: ReactNode }[] }) {
  const id = useId();
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}>
          {t.icon && <Icon name={t.icon} size={15} />}
          {t.label}
          {t.badge}
          {value === t.value && <motion.span layoutId={`${id}-line`} className="tabs-line" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
        </button>
      ))}
    </div>
  );
}

export function ChipInput({ value, onChange, placeholder, label, suggestions = [] }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; label: string; suggestions?: string[] }) {
  const [text, setText] = useState("");
  const listId = useId();
  const add = (raw: string) => {
    const v = raw.trim().replace(/,$/, "");
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    onChange([...value, v]);
  };
  return (
    <div className="chip-in" onClick={(e) => (e.currentTarget.querySelector("input") as HTMLInputElement)?.focus()}>
      {value.map((v) => (
        <span key={v} className="chip-tag">
          {v}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>
            <Icon name="x" size={12} />
          </button>
        </span>
      ))}
      <input
        value={text}
        aria-label={label}
        placeholder={value.length ? "" : placeholder}
        list={suggestions.length ? listId : undefined}
        onChange={(e) => {
          const v = e.target.value;
          if (v.endsWith(",")) {
            add(v);
            setText("");
          } else setText(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
            setText("");
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          if (text) {
            add(text);
            setText("");
          }
        }}
      />
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}

export function Badge({ tone = "default", children, dot }: { tone?: "default" | "ok" | "warn" | "danger" | "accent"; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`badge ${tone !== "default" ? `badge--${tone}` : ""}`}>
      {dot && <i aria-hidden="true" />}
      {children}
    </span>
  );
}

export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="ph">
      <div>
        {back && (
          <a className="ph-back" href={back.href}>
            <Icon name="arrowLeft" size={14} /> {back.label}
          </a>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="ph-actions">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, actions, children, className = "", bodyClass = "" }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={`panel-body ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function Empty({ icon = "folder", title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-ico">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/* ---------- Overlays ---------- */
export function Portal({ children }: { children: ReactNode }) {
  const [cls, setCls] = useState<string | null>(null);
  useEffect(() => {
    const root = document.querySelector(".adm-root");
    setCls((root?.className ?? "adm").replace("adm-root", "").trim());
  }, []);
  if (cls === null) return null;
  return createPortal(
    <div className={`${cls} adm-portal`} style={{ minHeight: 0, background: "transparent" }}>
      {children}
    </div>,
    document.body,
  );
}

export function Dialog({ open, onClose, title, description, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "md" | "lg" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    setTimeout(() => ref.current?.querySelector<HTMLElement>("input, textarea, select, button.b--primary, button.b--danger, button")?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <motion.div className="dlg-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <motion.div
              ref={ref}
              className={`dlg ${size === "lg" ? "dlg--lg" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 460, damping: 36 }}
            >
              <div className="dlg-head">
                <div>
                  <h2>{title}</h2>
                  {description && <p>{description}</p>}
                </div>
                <Button variant="ghost" size="sm" iconOnly icon="x" onClick={onClose}>
                  Close
                </Button>
              </div>
              {children && <div className="dlg-body">{children}</div>}
              {footer && <div className="dlg-foot">{footer}</div>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

/** A small dropdown menu anchored to its trigger. */
export function Menu({
  trigger,
  children,
  align = "end",
  side = "bottom",
  width,
}: {
  trigger: (props: { onClick: () => void; "aria-expanded": boolean }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  side?: "bottom" | "top";
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="pop-wrap" ref={wrap}>
      {trigger({ onClick: () => setOpen((o) => !o), "aria-expanded": open })}
      <AnimatePresence>
        {open && (
          <motion.div
            className="menu"
            role="menu"
            style={{ [side === "top" ? "bottom" : "top"]: "calc(100% + 6px)", [align === "end" ? "right" : "left"]: 0, width }}
            initial={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Unsaved changes bar ---------- */
export function SaveBar({ dirty, saving, onSave, onDiscard, label = "Unsaved changes" }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void; label?: string }) {
  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        onSave();
      }
    };
    window.addEventListener("beforeunload", onBefore);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("beforeunload", onBefore);
      window.removeEventListener("keydown", onKey);
    };
  }, [dirty, onSave]);
  return (
    <AnimatePresence>
      {(dirty || saving) && (
        <motion.div className="savebar" role="region" aria-label="Unsaved changes" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 34 }}>
          <span>
            <i aria-hidden="true" />
            {label}
          </span>
          <Button variant="ghost" onClick={onDiscard} disabled={saving}>
            Discard
          </Button>
          <Button className="b--save" onClick={onSave} loading={saving}>
            Save <ModKey k="S" style={{ marginLeft: 4 }} />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Local editable copy of server data with a dirty flag. */
export function useDraft<T>(initial: T) {
  const [base, setBase] = useState(initial);
  const [value, setValue] = useState(initial);
  const dirty = JSON.stringify(base) !== JSON.stringify(value);
  return {
    value,
    base,
    set: setValue,
    update: (patch: Partial<T>) => setValue((v) => ({ ...v, ...patch })),
    dirty,
    reset: () => setValue(base),
    commit: (next?: T) => {
      const v = next ?? value;
      setBase(v);
      setValue(v);
    },
  };
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
