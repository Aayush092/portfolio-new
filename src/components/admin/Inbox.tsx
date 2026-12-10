"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { deleteMessage, emptySpam, updateMessage } from "@/app/admin/actions/inbox";
import { saveSitePart } from "@/app/admin/actions/site";
import { Icon } from "@/components/Icon";
import type { SiteData } from "@/lib/site/schema";
import { useToast } from "./Toaster";
import { Badge, Button, ChipInput, ConfirmDialog, Empty, Field, Input, PageHeader, Portal, Segmented, Textarea, ToggleRow, timeAgo, useDraft } from "./ui";

export type MessageDTO = { id: string; name: string; email: string; body: string; timing: string | null; budget: string | null; status: "NEW" | "READ" | "ARCHIVED" | "SPAM"; starred: boolean; spamReason?: string | null; createdAt: string };
type Folder = "inbox" | "starred" | "archived" | "spam";

function FormSettings({ initial, onClose }: { initial: SiteData["contact"]; onClose: () => void }) {
  const d = useDraft(initial);
  const c = d.value;
  const [saving, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <motion.aside className="drawer" initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }} transition={{ type: "spring", stiffness: 420, damping: 40 }} aria-label="Contact form settings">
      <div className="drawer-head">
        <strong>Contact form</strong>
        <Button size="sm" variant="ghost" iconOnly icon="x" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="drawer-body stack">
        <Field label="Form title" optional>
          <Input value={c.formTitle} onChange={(e) => d.set({ ...c, formTitle: e.target.value })} />
        </Field>
        <div>
          <ToggleRow title="Ask when they need it" checked={c.askTiming} onChange={(v) => d.set({ ...c, askTiming: v })} />
          {c.askTiming && <ChipInput label="Timing options" value={c.timingOptions} onChange={(timingOptions) => d.set({ ...c, timingOptions })} />}
          <ToggleRow title="Ask for a rough budget" checked={c.askBudget} onChange={(v) => d.set({ ...c, askBudget: v })} />
          {c.askBudget && <ChipInput label="Budget options" value={c.budgetOptions} onChange={(budgetOptions) => d.set({ ...c, budgetOptions })} />}
        </div>
        <Field label="Message after sending">
          <Textarea value={c.successMessage} rows={2} onChange={(e) => d.set({ ...c, successMessage: e.target.value })} />
        </Field>
        <Field label="Privacy note" optional hint="Shown next to the send button.">
          <Textarea value={c.privacyNote} rows={2} onChange={(e) => d.set({ ...c, privacyNote: e.target.value })} />
        </Field>
        <div className="fields-2">
          <Field label="Booking link label" optional>
            <Input value={c.bookingLabel} onChange={(e) => d.set({ ...c, bookingLabel: e.target.value })} />
          </Field>
          <Field label="Booking link" optional>
            <Input value={c.bookingUrl} placeholder="https://cal.com/…" onChange={(e) => d.set({ ...c, bookingUrl: e.target.value })} />
          </Field>
        </div>
        <p className="f-hint">To get an email for every message, set RESEND_API_KEY and NOTIFY_EMAIL_TO on the server.</p>
      </div>
      <div className="drawer-foot">
        <Button onClick={d.reset} disabled={!d.dirty}>
          Discard
        </Button>
        <Button
          variant="primary"
          disabled={!d.dirty}
          loading={saving}
          onClick={() =>
            start(async () => {
              const r = await saveSitePart("contact", c);
              if (!r.ok) return toast.error("Couldn't save", r.error);
              d.commit();
              toast.ok("Form settings saved", "Publish to update the site.");
              router.refresh();
            })
          }
        >
          Save
        </Button>
      </div>
    </motion.aside>
  );
}

export function Inbox({ initial, contact, openId }: { initial: MessageDTO[]; contact: SiteData["contact"]; openId: string | null }) {
  const [items, setItems] = useState(initial);
  const [folder, setFolder] = useState<Folder>("inbox");
  const [q, setQ] = useState("");
  const [current, setCurrent] = useState<string | null>(openId ?? initial.find((m) => m.status === "NEW" || m.status === "READ")?.id ?? null);
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "spam" | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const inFolder = (m: MessageDTO, f: Folder) => (f === "inbox" ? m.status === "NEW" || m.status === "READ" : f === "starred" ? m.starred && m.status !== "SPAM" : f === "archived" ? m.status === "ARCHIVED" : m.status === "SPAM");
  const shown = useMemo(() => items.filter((m) => inFolder(m, folder) && (!q || `${m.name} ${m.email} ${m.body}`.toLowerCase().includes(q.toLowerCase()))), [items, folder, q]);
  const msg = items.find((m) => m.id === current) ?? null;
  const counts = { inbox: items.filter((m) => m.status === "NEW").length, spam: items.filter((m) => m.status === "SPAM").length };

  const patch = (m: MessageDTO, p: Partial<Pick<MessageDTO, "status" | "starred">>, note?: string) => {
    setItems((list) => list.map((x) => (x.id === m.id ? { ...x, ...p } : x)));
    start(async () => {
      const r = await updateMessage(m.id, p);
      if (!r.ok) {
        toast.error("Couldn't update the message", r.error);
        setItems((list) => list.map((x) => (x.id === m.id ? m : x)));
        return;
      }
      if (note) toast.ok(note);
      router.refresh();
    });
  };

  useEffect(() => {
    if (msg && msg.status === "NEW") patch(msg, { status: "READ" });
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader
        title="Inbox"
        description="Messages sent through your contact form."
        actions={
          <Button icon="settings" onClick={() => setSettings(true)}>
            Form settings
          </Button>
        }
      />
      <div className="row-between" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <Segmented<Folder>
          label="Folder"
          value={folder}
          onChange={setFolder}
          options={[
            { value: "inbox", label: counts.inbox ? `Inbox ${counts.inbox}` : "Inbox" },
            { value: "starred", label: "Starred" },
            { value: "archived", label: "Archived" },
            { value: "spam", label: counts.spam ? `Spam ${counts.spam}` : "Spam" },
          ]}
        />
        <div className="row">
          {folder === "spam" && counts.spam > 0 && (
            <Button size="sm" variant="danger-ghost" icon="trash" onClick={() => setConfirm("spam")}>
              Empty spam
            </Button>
          )}
          <div className="in-group" style={{ width: 260 }}>
            <span className="in-affix">
              <Icon name="search" size={15} />
            </span>
            <Input placeholder="Search messages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search messages" />
          </div>
        </div>
      </div>
      <section className="panel inbox">
        <div className="inbox-list" role="list">
          {shown.length ? (
            shown.map((m) => (
              <button key={m.id} type="button" role="listitem" className={`inbox-item ${m.id === current ? "is-on" : ""} ${m.status === "NEW" ? "is-unread" : ""}`} onClick={() => setCurrent(m.id)}>
                <span className="row-between">
                  <strong>{m.name}</strong>
                  <span className="muted small" suppressHydrationWarning>
                    {timeAgo(m.createdAt)}
                  </span>
                </span>
                <span className="muted small" style={{ display: "block" }}>
                  {m.email}
                </span>
                <p>{m.body}</p>
              </button>
            ))
          ) : (
            <Empty icon="inbox" title={folder === "inbox" ? "You're all caught up" : "Nothing here"}>
              {folder === "inbox" ? "New messages from your contact form will land here." : "Messages you move here will show up."}
            </Empty>
          )}
        </div>
        <div className="inbox-view">
          <AnimatePresence mode="wait">
            {msg ? (
              <motion.div key={msg.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <div className="inbox-view-head">
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 700 }}>{msg.name}</h2>
                    <p className="muted" suppressHydrationWarning>
                      <a href={`mailto:${msg.email}`}>{msg.email}</a>, {new Date(msg.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
                      {msg.timing && <Badge tone="accent">Needs it: {msg.timing}</Badge>}
                      {msg.budget && <Badge tone="accent">Budget: {msg.budget}</Badge>}
                      {msg.status === "SPAM" && <Badge tone="danger">Spam</Badge>}
                      {msg.status === "ARCHIVED" && <Badge>Archived</Badge>}
                    </div>
                    {msg.status === "SPAM" && msg.spamReason && (
                      <p className="muted small" style={{ marginTop: 8 }}>
                        Flagged because: {msg.spamReason}. If it&apos;s genuine, move it to the inbox.
                      </p>
                    )}
                  </div>
                  <div className="row" style={{ flexWrap: "wrap" }}>
                    <a className="b b--primary" href={`mailto:${msg.email}?subject=${encodeURIComponent("Re: your message")}&body=${encodeURIComponent(`\n\n> ${msg.body.split("\n").join("\n> ")}`)}`}>
                      <Icon name="reply" size={16} /> Reply
                    </a>
                    <Button iconOnly icon="star" onClick={() => patch(msg, { starred: !msg.starred })} title={msg.starred ? "Unstar" : "Star"} style={msg.starred ? { color: "#e8a600" } : undefined}>
                      {msg.starred ? "Unstar" : "Star"}
                    </Button>
                    {msg.status === "ARCHIVED" || msg.status === "SPAM" ? (
                      <Button icon="inbox" onClick={() => patch(msg, { status: "READ" }, "Moved to inbox")}>
                        Move to inbox
                      </Button>
                    ) : (
                      <Button icon="archive" onClick={() => patch(msg, { status: "ARCHIVED" }, "Archived")}>
                        Archive
                      </Button>
                    )}
                    {msg.status !== "SPAM" && (
                      <Button iconOnly icon="alert" title="Mark as spam" onClick={() => patch(msg, { status: "SPAM" }, "Marked as spam")}>
                        Mark as spam
                      </Button>
                    )}
                    {msg.status === "READ" && (
                      <Button iconOnly icon="mail" title="Mark as unread" onClick={() => patch(msg, { status: "NEW" })}>
                        Mark as unread
                      </Button>
                    )}
                    <Button iconOnly icon="trash" variant="danger-ghost" title="Delete" onClick={() => setConfirm("delete")}>
                      Delete
                    </Button>
                  </div>
                </div>
                <p className="inbox-body">{msg.body}</p>
              </motion.div>
            ) : (
              <Empty icon="mail" title="Choose a message">
                Pick a message on the left to read it.
              </Empty>
            )}
          </AnimatePresence>
        </div>
      </section>
      <Portal>
        <AnimatePresence>{settings && <FormSettings initial={contact} onClose={() => setSettings(false)} />}</AnimatePresence>
      </Portal>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === "spam" ? "Delete all spam?" : `Delete the message from ${msg?.name}?`}
        description="This can't be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() =>
          start(async () => {
            if (confirm === "spam") {
              const r = await emptySpam();
              if (!r.ok) return toast.error("Couldn't empty spam", r.error);
              setItems((list) => list.filter((m) => m.status !== "SPAM"));
              toast.ok(`Deleted ${r.data.deleted} spam ${r.data.deleted === 1 ? "message" : "messages"}`);
            } else if (msg) {
              const r = await deleteMessage(msg.id);
              if (!r.ok) return toast.error("Couldn't delete", r.error);
              setItems((list) => list.filter((m) => m.id !== msg.id));
              setCurrent(null);
              toast.ok("Message deleted");
            }
            setConfirm(null);
            router.refresh();
          })
        }
      />
    </>
  );
}
