"use client";

import { useActionState } from "react";
import { setupOwner, type LoginState } from "@/app/admin/actions/auth";
import { Field, Input } from "@/components/admin/ui";
import { Icon } from "@/components/Icon";

export function SetupForm({ needsKey }: { needsKey: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(setupOwner, { step: "password" });
  return (
    <form className="login-form" action={action}>
      <span className="empty-ico" style={{ marginBottom: 18 }}>
        <Icon name="user" size={22} />
      </span>
      <h1>Create your account</h1>
      <p>This is the first sign-in for this site. The account you create becomes the owner.</p>
      <div className="stack" style={{ marginTop: 24 }}>
        {state.error && (
          <p className="login-alert" role="alert">
            <Icon name="alert" size={16} /> {state.error}
          </p>
        )}
        <Field label="Your name" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required autoFocus />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="username" defaultValue={state.email} required />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 12 characters. A short sentence works well.">
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        {needsKey && (
          <Field label="Setup key" htmlFor="setupKey" hint="The ADMIN_SETUP_KEY you set when deploying. It proves this site is yours.">
            <Input id="setupKey" name="setupKey" type="password" autoComplete="off" required />
          </Field>
        )}
        <button className="b b--primary b--lg" type="submit" disabled={pending} style={{ width: "100%" }}>
          {pending ? <span className="b-spin" /> : null}
          Create account and sign in
        </button>
      </div>
    </form>
  );
}
