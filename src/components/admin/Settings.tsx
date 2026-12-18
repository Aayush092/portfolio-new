"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { beginTwoFactor, changePassword, confirmTwoFactor, createUser, disableTwoFactor, removeUser, revokeSession, updateAccount } from "@/app/admin/actions/auth";
import { clearAnalytics } from "@/app/admin/actions/data";
import { importSite, saveSitePart } from "@/app/admin/actions/site";
import { Icon } from "@/components/Icon";
import type { SiteData } from "@/lib/site/schema";
import { Passkeys } from "./Passkeys";
import { useToast } from "./Toaster";
import { Badge, Button, ChipInput, ConfirmDialog, Dialog, Field, Input, PageHeader, Panel, SaveBar, Segmented, Tabs, ToggleRow, timeAgo, useDraft } from "./ui";

type Tab = "account" | "security" | "team" | "features" | "data";
type SessionRow = { id: string; userAgent: string | null; ip: string | null; lastSeenAt: string; current: boolean };
type UserRow = { id: string; name: string; email: string; role: "OWNER" | "EDITOR"; lastLoginAt: string | null; twoFactor: boolean };

function device(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Linux/.test(ua) ? "Linux" : "";
  return `${browser}${os ? ` on ${os}` : ""}`;
}

export function Settings({
  me,
  sessions,
  users,
  features,
}: {
  me: { name: string; email: string; role: "OWNER" | "EDITOR"; twoFactor: boolean };
  sessions: SessionRow[];
  users: UserRow[];
  features: SiteData["features"];
}) {
  const [tab, setTab] = useState<Tab>("account");
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const owner = me.role === "OWNER";

  // Account
  const [acct, setAcct] = useState({ name: me.name, email: me.email });
  const [pw, setPw] = useState({ current: "", next: "" });

  // Two-step
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePw, setDisablePw] = useState("");

  // Team
  const [addOpen, setAddOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "EDITOR" as "OWNER" | "EDITOR" });
  const [removing, setRemoving] = useState<UserRow | null>(null);

  // Features
  const f = useDraft(features);
  const [savingF, startF] = useTransition();

  // Data
  const file = useRef<HTMLInputElement>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast.error("That didn't work", r.error);
      toast.ok(ok);
      after?.();
      router.refresh();
    });

  const tabs: { value: Tab; label: string }[] = [
    { value: "account", label: "Account" },
    { value: "security", label: "Security" },
    ...(owner ? [{ value: "team" as Tab, label: "Team" }] : []),
    { value: "features", label: "Features" },
    ...(owner ? [{ value: "data" as Tab, label: "Data" }] : []),
  ];

  return (
    <>
      <PageHeader title="Settings" description="Your account, who can sign in, site features and your data." />
      <Tabs value={tab} onChange={setTab} tabs={tabs} />

      {tab === "account" && (
        <div className="grid">
          <div className="span-6">
            <Panel title="Your details">
              <div className="fields">
                <Field label="Name">
                  <Input value={acct.name} onChange={(e) => setAcct({ ...acct, name: e.target.value })} />
                </Field>
                <Field label="Email" hint="You sign in with this address.">
                  <Input type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} />
                </Field>
                <div>
                  <Button variant="primary" loading={pending} disabled={acct.name === me.name && acct.email === me.email} onClick={() => act(() => updateAccount(acct), "Details saved")}>
                    Save details
                  </Button>
                </div>
              </div>
            </Panel>
          </div>
          <div className="span-6">
            <Panel title="Password" description="Changing it signs you out everywhere else.">
              <div className="fields">
                <Field label="Current password">
                  <Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
                </Field>
                <Field label="New password" hint="At least 12 characters. A short sentence works well.">
                  <Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
                </Field>
                <div>
                  <Button variant="primary" loading={pending} disabled={!pw.current || !pw.next} onClick={() => act(() => changePassword(pw), "Password changed", () => setPw({ current: "", next: "" }))}>
                    Change password
                  </Button>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "security" && (
        <div className="grid">
          <div className="span-6">
            <Panel title="Two-step sign-in" description="Ask for a code from an authenticator app as well as your password.">
              {me.twoFactor ? (
                <div className="stack">
                  <p className="row">
                    <Badge tone="ok" dot>
                      On
                    </Badge>
                    <span className="muted small">You&apos;ll be asked for a code each time you sign in.</span>
                  </p>
                  <div>
                    <Button variant="danger-ghost" onClick={() => setDisableOpen(true)}>
                      Turn off
                    </Button>
                  </div>
                </div>
              ) : setup ? (
                <div className="stack">
                  <p className="small">1. Scan this with an authenticator app such as 1Password, Google Authenticator or Authy.</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} style={{ borderRadius: 10, boxShadow: "0 0 0 1px var(--a-line)" }} />
                  <p className="muted small">
                    Can&apos;t scan? Enter this key: <code style={{ wordBreak: "break-all" }}>{setup.secret}</code>
                  </p>
                  <Field label="2. Enter the 6-digit code it shows">
                    <Input className="otp" inputMode="numeric" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} style={{ maxWidth: 200 }} />
                  </Field>
                  <div className="row">
                    <Button variant="primary" loading={pending} disabled={code.replace(/\s/g, "").length !== 6} onClick={() => act(() => confirmTwoFactor(code), "Two-step sign-in is on", () => { setSetup(null); setCode(""); })}>
                      Turn on
                    </Button>
                    <Button variant="ghost" onClick={() => setSetup(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="stack">
                  <p className="row">
                    <Badge dot>Off</Badge>
                    <span className="muted small">Recommended for the owner account.</span>
                  </p>
                  <div>
                    <Button
                      variant="primary"
                      icon="shield"
                      loading={pending}
                      onClick={() =>
                        start(async () => {
                          const r = await beginTwoFactor();
                          if (!r.ok) return toast.error("Couldn't start setup", r.error);
                          setSetup(r.data);
                        })
                      }
                    >
                      Set up two-step sign-in
                    </Button>
                  </div>
                </div>
              )}
            </Panel>
          </div>
          <div className="span-6">
            <Passkeys />
          </div>
          <div className="span-6">
            <Panel title="Where you're signed in">
              <div className="stack" style={{ gap: 0 }}>
                {sessions.map((s) => (
                  <div key={s.id} className="row-between" style={{ padding: "10px 0", borderTop: "1px solid var(--a-line)" }}>
                    <div className="row">
                      <Icon name={/iPhone|Android/.test(s.userAgent ?? "") ? "phone" : "monitor"} size={18} />
                      <div>
                        <strong style={{ fontWeight: 600 }}>{device(s.userAgent)}</strong>
                        <p className="muted small">
                          {s.current ? "This browser" : `Active ${timeAgo(s.lastSeenAt)}`}
                          {s.ip ? `, ${s.ip}` : ""}
                        </p>
                      </div>
                    </div>
                    {s.current ? <Badge tone="ok">Current</Badge> : <Button size="sm" onClick={() => act(() => revokeSession(s.id), "Signed out that session")}>Sign out</Button>}
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "team" && owner && (
        <Panel
          title="People who can sign in"
          description="Editors can change content, layout and theme. Only owners manage people and data."
          actions={
            <Button size="sm" icon="plus" onClick={() => setAddOpen(true)}>
              Add person
            </Button>
          }
        >
          <div className="stack" style={{ gap: 0 }}>
            {users.map((u) => (
              <div key={u.id} className="row-between" style={{ padding: "12px 0", borderTop: "1px solid var(--a-line)" }}>
                <div className="row">
                  <span className="adm-avatar">{u.name.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <strong style={{ fontWeight: 600 }}>{u.name}</strong>
                    <p className="muted small">
                      {u.email}, {u.lastLoginAt ? `last signed in ${timeAgo(u.lastLoginAt)}` : "hasn't signed in yet"}
                    </p>
                  </div>
                </div>
                <div className="row">
                  {u.twoFactor && <Badge tone="ok">Two-step</Badge>}
                  <Badge tone={u.role === "OWNER" ? "accent" : "default"}>{u.role === "OWNER" ? "Owner" : "Editor"}</Badge>
                  {u.email !== me.email && (
                    <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => setRemoving(u)}>
                      Remove {u.name}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "features" && (
        <>
          <Panel>
            <ToggleRow title="Search menu" hint="Search for projects, pages and actions on the public site, with a button or Ctrl K (⌘K on a Mac)." checked={f.value.commandMenu} onChange={(v) => f.set({ ...f.value, commandMenu: v })} />
            <ToggleRow title="Contact form" hint="Messages land in your inbox. When off, only your email address shows." checked={f.value.contactForm} onChange={(v) => f.set({ ...f.value, contactForm: v })} />
            <ToggleRow title="Analytics" hint="Counts page views without cookies or third parties." checked={f.value.analytics} onChange={(v) => f.set({ ...f.value, analytics: v })} />
            <ToggleRow title="Respect Do Not Track" hint="Skip counting visitors whose browser asks not to be tracked." checked={f.value.respectDoNotTrack} onChange={(v) => f.set({ ...f.value, respectDoNotTrack: v })} disabled={!f.value.analytics} />
          </Panel>
          <Panel
            title="Spam protection"
            description="The contact form already drops bots, limits each visitor to 5 messages an hour and 15 a day, and scores messages for links, sales phrases and repeats. Messages that score high go to the Spam folder with the reasons, and you aren't emailed about them."
          >
            <Field label="Blocked words" optional hint="Any message containing one of these is treated as spam. Press Enter or comma after each.">
              <ChipInput
                label="Blocked words"
                value={f.value.spamWords.split(",").map((w) => w.trim()).filter(Boolean)}
                onChange={(words) => f.set({ ...f.value, spamWords: words.join(", ") })}
                placeholder="crypto, guest post…"
              />
            </Field>
          </Panel>
          <SaveBar
            dirty={f.dirty}
            saving={savingF}
            onDiscard={f.reset}
            onSave={() =>
              startF(async () => {
                const r = await saveSitePart("features", f.value);
                if (!r.ok) return toast.error("Couldn't save", r.error);
                f.commit();
                toast.ok("Features saved", "Publish to apply them to the site.");
                router.refresh();
              })
            }
          />
        </>
      )}

      {tab === "data" && owner && (
        <div className="grid">
          <div className="span-6">
            <Panel title="Export" description="Download every setting, project and file record as one JSON file.">
              <a className="b b--primary" href="/api/admin/export" download>
                <Icon name="download" size={16} /> Download export
              </a>
            </Panel>
          </div>
          <div className="span-6">
            <Panel title="Import settings" description="Load settings from an export. They arrive as unpublished changes, so you can review before publishing.">
              <input
                ref={file}
                type="file"
                accept="application/json"
                hidden
                onChange={async (e) => {
                  const fl = e.target.files?.[0];
                  if (!fl) return;
                  const text = await fl.text();
                  act(() => importSite(text), "Settings imported as unpublished changes");
                  e.target.value = "";
                }}
              />
              <Button icon="upload" onClick={() => file.current?.click()} loading={pending}>
                Choose a file
              </Button>
            </Panel>
          </div>
          <div className="span-6">
            <Panel title="Analytics data" description="Remove all page view counts, for example to drop the sample data that came with the site.">
              <Button variant="danger-ghost" icon="trash" onClick={() => setClearOpen(true)}>
                Clear analytics
              </Button>
            </Panel>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={disableOpen}
        onClose={() => setDisableOpen(false)}
        title="Turn off two-step sign-in?"
        description={
          <Field label="Your password">
            <Input type="password" value={disablePw} onChange={(e) => setDisablePw(e.target.value)} autoComplete="current-password" />
          </Field>
        }
        confirmLabel="Turn off"
        danger
        loading={pending}
        onConfirm={() => act(() => disableTwoFactor(disablePw), "Two-step sign-in is off", () => { setDisableOpen(false); setDisablePw(""); })}
      />
      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a person"
        description="Share the temporary password with them privately. They can change it after signing in."
        footer={
          <>
            <Button onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={pending} onClick={() => act(() => createUser(newUser), `${newUser.name} can now sign in`, () => { setAddOpen(false); setNewUser({ name: "", email: "", password: "", role: "EDITOR" }); })}>
              Add person
            </Button>
          </>
        }
      >
        <div className="fields">
          <Field label="Name">
            <Input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
          </Field>
          <Field label="Temporary password" hint="At least 12 characters.">
            <Input type="text" autoComplete="off" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
          </Field>
          <Field label="Role">
            <Segmented
              label="Role"
              value={newUser.role}
              onChange={(role) => setNewUser({ ...newUser, role })}
              options={[
                { value: "EDITOR", label: "Editor" },
                { value: "OWNER", label: "Owner" },
              ]}
            />
          </Field>
        </div>
      </Dialog>
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name}?`}
        description="They'll be signed out and won't be able to sign in again."
        confirmLabel="Remove"
        danger
        loading={pending}
        onConfirm={() => removing && act(() => removeUser(removing.id), `${removing.name} removed`, () => setRemoving(null))}
      />
      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear all analytics?"
        description="Every page view count is deleted. This can't be undone."
        confirmLabel="Clear analytics"
        danger
        loading={pending}
        onConfirm={() => act(() => clearAnalytics(), "Analytics cleared", () => setClearOpen(false))}
      />
    </>
  );
}
