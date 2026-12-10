"use client";

import { AnimatePresence, motion } from "motion/react";
import { useActionState, useEffect, useState } from "react";
import { contactFormToken, sendMessage, type ContactState } from "@/app/(site)/actions";
import { Icon } from "@/components/Icon";

export function ContactForm({
  title,
  askTiming,
  timingOptions,
  askBudget,
  budgetOptions,
  privacyNote,
}: {
  title: string;
  askTiming: boolean;
  timingOptions: string[];
  askBudget: boolean;
  budgetOptions: string[];
  privacyNote: string;
}) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, { status: "idle" });
  const [token, setToken] = useState("");
  const [timing, setTiming] = useState("");
  const [budget, setBudget] = useState("");
  const [dismissed, setDismissed] = useState<ContactState | null>(null);
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    let live = true;
    contactFormToken()
      .then((t) => live && setToken(t))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [formKey]);

  const sent = state.status === "ok" && state !== dismissed;

  return (
    <div className="cform-wrap">
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div
            key="sent"
            className="cform-sent"
            role="status"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            <span className="cform-check">
              <Icon name="check" size={22} strokeWidth={2.2} />
            </span>
            <h3>Message sent</h3>
            <p>{state.message || "Thanks, I'll be in touch soon."}</p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setDismissed(state);
                setTiming("");
                setBudget("");
                setFormKey((k) => k + 1);
              }}
            >
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form
            key={`form-${formKey}`}
            action={action}
            className="cform"
            noValidate
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {title && <h3 className="cform-title">{title}</h3>}
            <input type="hidden" name="ft" value={token} />
            <div className="hp" aria-hidden="true">
              <label>
                Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div className="cform-row">
              <div className="field-group">
                <label htmlFor="cf-name">Your name</label>
                <input id="cf-name" name="name" autoComplete="name" defaultValue={state.values?.name} aria-invalid={!!state.errors?.name} aria-describedby={state.errors?.name ? "cf-name-err" : undefined} />
                {state.errors?.name && <p id="cf-name-err" className="field-err">{state.errors.name}</p>}
              </div>
              <div className="field-group">
                <label htmlFor="cf-email">Email</label>
                <input id="cf-email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} aria-invalid={!!state.errors?.email} aria-describedby={state.errors?.email ? "cf-email-err" : undefined} />
                {state.errors?.email && <p id="cf-email-err" className="field-err">{state.errors.email}</p>}
              </div>
            </div>
            <div className="field-group">
              <label htmlFor="cf-body">What do you need built?</label>
              <textarea id="cf-body" name="body" rows={5} defaultValue={state.values?.body} aria-invalid={!!state.errors?.body} aria-describedby={state.errors?.body ? "cf-body-err" : undefined} />
              {state.errors?.body && <p id="cf-body-err" className="field-err">{state.errors.body}</p>}
            </div>
            {askTiming && timingOptions.length > 0 && (
              <fieldset className="field-group">
                <legend>When do you need it?</legend>
                <input type="hidden" name="timing" value={timing} />
                <div className="chips">
                  {timingOptions.map((t) => (
                    <button key={t} type="button" className={`chip ${timing === t ? "is-on" : ""}`} aria-pressed={timing === t} onClick={() => setTiming(timing === t ? "" : t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {askBudget && budgetOptions.length > 0 && (
              <fieldset className="field-group">
                <legend>Rough budget</legend>
                <input type="hidden" name="budget" value={budget} />
                <div className="chips">
                  {budgetOptions.map((b) => (
                    <button key={b} type="button" className={`chip ${budget === b ? "is-on" : ""}`} aria-pressed={budget === b} onClick={() => setBudget(budget === b ? "" : b)}>
                      {b}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {state.status === "error" && state.message && (
              <p className="form-alert" role="alert">
                <Icon name="alert" size={16} /> {state.message}
              </p>
            )}
            <div className="cform-foot">
              {privacyNote && <p>{privacyNote}</p>}
              <button className="btn btn-primary" type="submit" disabled={pending}>
                {pending ? "Sending…" : "Send message"}
                <Icon name="send" size={16} />
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
