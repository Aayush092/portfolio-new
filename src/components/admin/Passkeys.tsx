"use client";

import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { useEffect, useState, useTransition } from "react";
import { deletePasskey, listPasskeys, passkeyRegistrationOptions, renamePasskey, verifyPasskeyRegistration, type PasskeyDTO } from "@/app/admin/actions/passkeys";
import { Icon } from "@/components/Icon";
import { useToast } from "./Toaster";
import { Badge, Button, ConfirmDialog, Input, Panel, timeAgo } from "./ui";

/** Settings → Security: add, rename and remove passkeys for the signed-in account. */
export function Passkeys() {
  const [items, setItems] = useState<PasskeyDTO[] | null>(null);
  const [supported, setSupported] = useState(true);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState<PasskeyDTO | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  const reload = () => listPasskeys().then(setItems).catch(() => setItems([]));
  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
    reload();
  }, []);

  const add = () =>
    start(async () => {
      const opts = await passkeyRegistrationOptions();
      if (!opts.ok) return toast.error("Couldn't start", opts.error);
      try {
        const response = await startRegistration({ optionsJSON: opts.data });
        const r = await verifyPasskeyRegistration(response, name);
        if (!r.ok) return toast.error("Couldn't add the passkey", r.error);
        setName("");
        toast.ok("Passkey added", "Next time, choose “Sign in with a passkey”.");
        await reload();
      } catch (err) {
        const e = err as { name?: string; message?: string };
        if (e.name === "InvalidStateError") toast.error("Already added", "This device already has a passkey for this site.");
        else if (e.name !== "NotAllowedError" && e.name !== "AbortError") toast.error("Couldn't add the passkey", e.message);
      }
    });

  return (
    <Panel title="Passkeys" description="Sign in with Touch ID, Face ID, Windows Hello or a security key instead of a password. A passkey also replaces the two-step code.">
      {!supported ? (
        <p className="muted small">This browser can&apos;t create passkeys. Try a recent version of Safari, Chrome, Edge or Firefox.</p>
      ) : (
        <div className="stack" style={{ gap: 0 }}>
          {items === null ? (
            <p className="muted small">Loading…</p>
          ) : items.length === 0 ? (
            <p className="muted small" style={{ paddingBottom: 10 }}>
              No passkeys yet. Add one on each device you sign in from.
            </p>
          ) : (
            items.map((p) => (
              <div key={p.id} className="pk-row">
                <span className="pk-ico" aria-hidden="true">
                  <Icon name="key" size={16} />
                </span>
                <div style={{ minWidth: 0 }}>
                  {editing?.id === p.id ? (
                    <form
                      className="row"
                      style={{ gap: 6 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        start(async () => {
                          const r = await renamePasskey(p.id, editing.name);
                          if (!r.ok) return toast.error("Couldn't rename", r.error);
                          setEditing(null);
                          await reload();
                        });
                      }}
                    >
                      <Input value={editing.name} onChange={(e) => setEditing({ id: p.id, name: e.target.value })} aria-label="Passkey name" autoFocus maxLength={60} />
                      <Button size="sm" type="submit" loading={pending}>
                        Save
                      </Button>
                    </form>
                  ) : (
                    <>
                      <strong style={{ fontWeight: 600 }}>{p.name}</strong>{" "}
                      {p.backedUp && <Badge>Synced</Badge>}
                      <p className="muted small" suppressHydrationWarning>
                        Added {timeAgo(p.createdAt)}
                        {p.lastUsedAt ? `, last used ${timeAgo(p.lastUsedAt)}` : ", not used yet"}
                      </p>
                    </>
                  )}
                </div>
                {editing?.id !== p.id && (
                  <div className="row" style={{ gap: 2 }}>
                    <Button size="sm" variant="ghost" iconOnly icon="pencil" onClick={() => setEditing({ id: p.id, name: p.name })}>
                      Rename {p.name}
                    </Button>
                    <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => setConfirm(p)}>
                      Remove {p.name}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
          <div className="row" style={{ gap: 8, paddingTop: 12, borderTop: items?.length ? "1px solid var(--a-line)" : undefined }}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. MacBook" aria-label="Name for the new passkey" maxLength={60} style={{ maxWidth: 220 }} />
            <Button variant="primary" icon="key" loading={pending} onClick={add}>
              Add a passkey
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Remove ${confirm?.name}?`}
        description="You won't be able to sign in with it any more. Your password still works. You can also delete it from your password manager or device settings."
        confirmLabel="Remove passkey"
        danger
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!confirm) return;
            const r = await deletePasskey(confirm.id);
            if (!r.ok) return toast.error("Couldn't remove", r.error);
            toast.ok("Passkey removed");
            setConfirm(null);
            await reload();
          })
        }
      />
    </Panel>
  );
}
