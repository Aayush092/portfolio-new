"use client";

import { browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, startAuthentication, WebAuthnAbortService } from "@simplewebauthn/browser";
import { AnimatePresence, motion } from "motion/react";
import { useActionState, useEffect, useState } from "react";
import { login, verifyLoginCode, type LoginState } from "@/app/admin/actions/auth";
import { passkeyLoginOptions, verifyPasskeyLogin } from "@/app/admin/actions/passkeys";
import { Field, Input } from "@/components/admin/ui";
import { Icon } from "@/components/Icon";

/** Signs in with a passkey. With autofill, the browser offers saved passkeys in the email field. */
async function passkeySignIn(autofill: boolean) {
  const opts = await passkeyLoginOptions();
  if (!opts.ok) throw new Error(opts.error);
  const response = await startAuthentication({ optionsJSON: opts.data, useBrowserAutofill: autofill });
  const r = await verifyPasskeyLogin(response);
  if (!r.ok) throw new Error(r.error);
  window.location.assign("/admin");
}

function quietError(err: unknown) {
  const name = (err as { name?: string })?.name;
  // Closing the browser's passkey prompt, or switching to the button, isn't an error worth showing.
  return name === "NotAllowedError" || name === "AbortError";
}

function PasskeyButton({ onError }: { onError: (message: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!browserSupportsWebAuthn()) return;
    setSupported(true);
    let live = true;
    browserSupportsWebAuthnAutofill().then((ok) => {
      if (ok && live) passkeySignIn(true).catch((err) => !quietError(err) && onError((err as Error).message));
    });
    return () => {
      live = false;
      WebAuthnAbortService.cancelCeremony();
    };
  }, [onError]);
  if (!supported) return null;
  return (
    <>
      <div className="login-or" role="separator">
        <span>or</span>
      </div>
      <button
        type="button"
        className="b b--lg"
        style={{ width: "100%" }}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          onError("");
          try {
            await passkeySignIn(false);
          } catch (err) {
            if (!quietError(err)) onError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? <span className="b-spin" /> : <Icon name="key" size={17} />}
        {busy ? "Waiting for your passkey…" : "Sign in with a passkey"}
      </button>
    </>
  );
}

export function LoginForm({ initialStep }: { initialStep: "password" | "totp" }) {
  const [pwState, pwAction, pwPending] = useActionState<LoginState, FormData>(login, { step: initialStep });
  const [codeState, codeAction, codePending] = useActionState<LoginState, FormData>(verifyLoginCode, { step: "totp" });
  const [show, setShow] = useState(false);
  const [passkeyError, setPasskeyError] = useState("");
  const step = codeState.error && codeState.step === "password" ? "password" : pwState.step;
  const error = step === "totp" ? codeState.error : passkeyError || (codeState.step === "password" ? codeState.error : undefined) || pwState.error;

  return (
    <div className="login-form">
      <AnimatePresence mode="wait" initial={false}>
        {step === "password" ? (
          <motion.form key="pw" action={pwAction} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }}>
            <h1>Sign in</h1>
            <p>Manage your portfolio&apos;s content, layout and theme.</p>
            <div className="stack" style={{ marginTop: 28 }}>
              {error && (
                <p className="login-alert" role="alert">
                  <Icon name="alert" size={16} /> {error}
                </p>
              )}
              <Field label="Email" htmlFor="email">
                <Input id="email" name="email" type="email" autoComplete="username webauthn" defaultValue={pwState.email} required autoFocus />
              </Field>
              <Field label="Password" htmlFor="password">
                <div className="in-group">
                  <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required />
                  <button type="button" className="b b--ghost b--sm b--icon" style={{ marginRight: 4 }} onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
                    <Icon name={show ? "eyeOff" : "eye"} size={16} />
                  </button>
                </div>
              </Field>
              <button className="b b--primary b--lg" type="submit" disabled={pwPending} style={{ width: "100%", marginTop: 4 }}>
                {pwPending ? <span className="b-spin" /> : null}
                {pwPending ? "Signing in…" : "Sign in"}
              </button>
              <PasskeyButton onError={setPasskeyError} />
            </div>
          </motion.form>
        ) : (
          <motion.form key="code" action={codeAction} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.25 }}>
            <span className="empty-ico" style={{ marginBottom: 18 }}>
              <Icon name="shield" size={22} />
            </span>
            <h1>Enter your code</h1>
            <p>Open your authenticator app and enter the 6-digit code for this site.</p>
            <div className="stack" style={{ marginTop: 24 }}>
              {error && (
                <p className="login-alert" role="alert">
                  <Icon name="alert" size={16} /> {error}
                </p>
              )}
              <Field label="Code" htmlFor="code">
                <Input id="code" name="code" className="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus />
              </Field>
              <button className="b b--primary b--lg" type="submit" disabled={codePending} style={{ width: "100%" }}>
                {codePending ? <span className="b-spin" /> : null}
                Verify and sign in
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
