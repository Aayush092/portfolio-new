"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { saveSitePart } from "@/app/admin/actions/site";
import { Icon } from "@/components/Icon";
import type { MediaDTO } from "@/lib/content/types";
import type { Experience, Profile, Service } from "@/lib/site/schema";
import { MediaPicker } from "./media";
import { SortableList } from "./Sortable";
import { useToast } from "./Toaster";
import { Badge, Button, Empty, Field, Input, PageHeader, Panel, SaveBar, Segmented, Switch, Textarea, useDraft } from "./ui";

const rid = () => Math.random().toString(36).slice(2, 10);

function useSave<K extends "profile" | "services" | "experience">(key: K, label: string) {
  const [saving, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = (value: Parameters<typeof saveSitePart<K>>[1], onOk: () => void) =>
    start(async () => {
      const r = await saveSitePart(key, value);
      if (!r.ok) return toast.error(`Couldn't save ${label}`, r.error);
      onOk();
      toast.ok(`${label[0].toUpperCase()}${label.slice(1)} saved`, "Publish to put it on the site.");
      router.refresh();
    });
  return { saving, save };
}

/* ---------- Profile ---------- */
export function ProfileEditor({ initial, media }: { initial: Profile; media: Record<string, MediaDTO> }) {
  const d = useDraft(initial);
  const p = d.value;
  const [files, setFiles] = useState(media);
  const { saving, save } = useSave("profile", "profile");
  const set = (patch: Partial<Profile>) => d.set({ ...p, ...patch });

  return (
    <>
      <PageHeader title="Profile" description="Who you are, what you do and how to reach you. Used across the hero, about section, footer and share images." />
      <div className="grid">
        <div className="span-8 stack">
          <Panel title="Introduction">
            <div className="fields">
              <div className="fields-2">
                <Field label="Name">
                  <Input value={p.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <Field label="Role">
                  <Input value={p.role} placeholder="Software engineer" onChange={(e) => set({ role: e.target.value })} />
                </Field>
              </div>
              <Field label="Headline" hint="One sentence about the work you do. The hero shows it next to your name." count={p.headline.length} max={260}>
                <Textarea value={p.headline} rows={2} onChange={(e) => set({ headline: e.target.value })} />
              </Field>
              <Field label="Short intro" optional count={p.intro.length} max={700}>
                <Textarea value={p.intro} rows={3} onChange={(e) => set({ intro: e.target.value })} />
              </Field>
              <div className="fields-2">
                <Field label="Location" optional>
                  <Input value={p.location} placeholder="Melbourne, working remotely" onChange={(e) => set({ location: e.target.value })} />
                </Field>
                <Field label="Public email" optional hint="Shown in the contact section and the search menu.">
                  <Input type="email" value={p.email} onChange={(e) => set({ email: e.target.value })} />
                </Field>
              </div>
              <TimeZoneField value={p.timezone} onChange={(timezone) => set({ timezone })} />
            </div>
          </Panel>
          <Panel title="Bio" description="Shown in the About section. The first paragraph is set larger.">
            <Textarea value={p.bio} rows={8} onChange={(e) => set({ bio: e.target.value })} aria-label="Bio" />
            <p className="f-hint" style={{ marginTop: 8 }}>
              Leave a blank line between paragraphs. You can use **bold**, _italic_ and [links](https://example.com).
            </p>
          </Panel>
          <Panel title="Links" description="Social profiles and other places people can find you." actions={<Button size="sm" icon="plus" onClick={() => set({ socials: [...p.socials, { id: rid(), label: "", url: "https://" }] })} disabled={p.socials.length >= 12}>Add link</Button>}>
            {p.socials.length ? (
              <SortableList items={p.socials} onReorder={(socials) => set({ socials })} as="div">
                {(s, handle) => (
                  <div className="row" style={{ marginBottom: 8 }}>
                    {handle}
                    <Input value={s.label} placeholder="GitHub" aria-label="Link name" style={{ maxWidth: 180 }} onChange={(e) => set({ socials: p.socials.map((x) => (x.id === s.id ? { ...x, label: e.target.value } : x)) })} />
                    <Input value={s.url} placeholder="https://" aria-label="Link address" onChange={(e) => set({ socials: p.socials.map((x) => (x.id === s.id ? { ...x, url: e.target.value } : x)) })} />
                    <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => set({ socials: p.socials.filter((x) => x.id !== s.id) })}>
                      Remove {s.label}
                    </Button>
                  </div>
                )}
              </SortableList>
            ) : (
              <p className="muted">No links yet.</p>
            )}
          </Panel>
        </div>
        <div className="span-4 stack">
          <Panel title="Availability" description="Shown in the hero, services and search menu.">
            <div className="stack">
              <Segmented
                full
                label="Availability"
                value={p.availability.status}
                onChange={(status) => set({ availability: { ...p.availability, status } })}
                options={[
                  { value: "open", label: "Open" },
                  { value: "limited", label: "Limited" },
                  { value: "closed", label: "Closed" },
                ]}
              />
              <Field label="Message">
                <Input value={p.availability.label} placeholder="Available from February 2027" onChange={(e) => set({ availability: { ...p.availability, label: e.target.value } })} />
              </Field>
              <Field label="Detail" optional>
                <Input value={p.availability.note} placeholder="Smaller fixes can often start sooner." onChange={(e) => set({ availability: { ...p.availability, note: e.target.value } })} />
              </Field>
              <div className="row" style={{ padding: 12, borderRadius: 10, background: "var(--a-sunken)" }}>
                <span style={{ width: 9, height: 9, borderRadius: "50%", background: p.availability.status === "open" ? "var(--a-ok)" : p.availability.status === "limited" ? "var(--a-warn)" : "var(--a-faint)" }} />
                <span className="small">
                  <strong>{p.availability.label || "No message"}</strong>
                  {p.availability.note && <span className="muted"> {p.availability.note}</span>}
                </span>
              </div>
            </div>
          </Panel>
          <Panel title="Portrait" description="A placeholder with your initials shows until you add one.">
            <MediaPicker label="portrait" value={p.portraitId ? (files[p.portraitId] ?? null) : null} onChange={(m) => { if (m) setFiles((f) => ({ ...f, [m.id]: m })); set({ portraitId: m?.id ?? null }); }} />
          </Panel>
          <Panel title="CV" description="Visitors can download it from the About section and the search menu.">
            <MediaPicker kind="pdf" label="CV" value={p.cvId ? (files[p.cvId] ?? null) : null} onChange={(m) => { if (m) setFiles((f) => ({ ...f, [m.id]: m })); set({ cvId: m?.id ?? null }); }} />
          </Panel>
        </div>
      </div>
      <SaveBar dirty={d.dirty} saving={saving} onDiscard={d.reset} onSave={() => save(p, () => d.commit())} />
    </>
  );
}

/* ---------- Services ---------- */
const STATUS = { open: "Open", waitlist: "Waitlist", closed: "Closed" } as const;

export function ServicesEditor({ initial }: { initial: Service[] }) {
  const d = useDraft(initial);
  const list = d.value;
  const [open, setOpen] = useState<string | null>(null);
  const { saving, save } = useSave("services", "services");
  const update = (s: Service) => d.set(list.map((x) => (x.id === s.id ? s : x)));

  return (
    <>
      <PageHeader
        title="Services"
        description="What you offer. Each service can show its terms and whether you're taking that kind of work right now."
        actions={
          <Button
            variant="primary"
            icon="plus"
            disabled={list.length >= 12}
            onClick={() => {
              const s: Service = { id: rid(), title: "New service", description: "", terms: "", status: "open", note: "" };
              d.set([...list, s]);
              setOpen(s.id);
            }}
          >
            Add service
          </Button>
        }
      />
      {list.length ? (
        <SortableList items={list} onReorder={d.set} as="div">
          {(s, handle) => (
            <div className={`card-item ${open === s.id ? "is-open" : ""}`} style={{ marginBottom: 10 }}>
              <div className="card-item-head">
                {handle}
                <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} style={{ all: "unset", flex: 1, minWidth: 0, cursor: "pointer" }} aria-expanded={open === s.id}>
                  <h3>{s.title || "Untitled service"}</h3>
                  <span className="sub">{s.terms || "No terms set"}</span>
                </button>
                <Badge tone={s.status === "open" ? "ok" : s.status === "waitlist" ? "warn" : "default"} dot>
                  {s.note || STATUS[s.status]}
                </Badge>
                <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => d.set(list.filter((x) => x.id !== s.id))}>
                  Remove {s.title}
                </Button>
                <Button size="sm" variant="ghost" iconOnly icon="chevronDown" className="chev" onClick={() => setOpen(open === s.id ? null : s.id)}>
                  {open === s.id ? "Collapse" : "Expand"}
                </Button>
              </div>
              <AnimatePresence initial={false}>
                {open === s.id && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
                    <div className="card-item-body fields">
                      <Field label="Title">
                        <Input value={s.title} onChange={(e) => update({ ...s, title: e.target.value })} />
                      </Field>
                      <Field label="Description" count={s.description.length} max={700}>
                        <Textarea value={s.description} rows={3} onChange={(e) => update({ ...s, description: e.target.value })} />
                      </Field>
                      <Field label="Terms" optional hint="How the work is usually scoped, for example Fixed scope, 4 to 10 weeks.">
                        <Input value={s.terms} onChange={(e) => update({ ...s, terms: e.target.value })} />
                      </Field>
                      <div className="fields-2">
                        <Field label="Status">
                          <Segmented
                            full
                            label="Status"
                            value={s.status}
                            onChange={(status) => update({ ...s, status })}
                            options={[
                              { value: "open", label: "Open" },
                              { value: "waitlist", label: "Waitlist" },
                              { value: "closed", label: "Closed" },
                            ]}
                          />
                        </Field>
                        <Field label="Status note" optional hint="Replaces the status label, for example Waitlist until April.">
                          <Input value={s.note} onChange={(e) => update({ ...s, note: e.target.value })} />
                        </Field>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </SortableList>
      ) : (
        <div className="panel">
          <Empty icon="briefcase" title="No services yet">
            Add what you offer, or hide the Services section in Layout.
          </Empty>
        </div>
      )}
      <p className="muted small" style={{ marginTop: 14 }}>
        <Icon name="layout" size={14} /> The section heading, layout and button are set in <a href="/admin/layout">Layout</a>.
      </p>
      <SaveBar dirty={d.dirty} saving={saving} onDiscard={d.reset} onSave={() => save(list, () => d.commit())} />
    </>
  );
}

/* ---------- Experience ---------- */
export function ExperienceEditor({ initial }: { initial: Experience[] }) {
  const d = useDraft(initial);
  const list = d.value;
  const { saving, save } = useSave("experience", "experience");
  const update = (e: Experience) => d.set(list.map((x) => (x.id === e.id ? e : x)));

  return (
    <>
      <PageHeader
        title="Experience"
        description="Your work history, newest first. Drag to reorder."
        actions={
          <Button variant="primary" icon="plus" onClick={() => d.set([{ id: rid(), period: "", role: "New role", org: "", summary: "", current: false }, ...list])} disabled={list.length >= 30}>
            Add role
          </Button>
        }
      />
      {list.length ? (
        <SortableList items={list} onReorder={d.set} as="div">
          {(e, handle) => (
            <div className="card-item" style={{ marginBottom: 10, padding: "10px 12px 14px 8px" }}>
              <div className="row" style={{ alignItems: "flex-start" }}>
                {handle}
                <div className="stack" style={{ flex: 1, gap: 10 }}>
                  <div className="fields-3">
                    <Field label="Period">
                      <Input value={e.period} placeholder="2023 – now" onChange={(ev) => update({ ...e, period: ev.target.value })} />
                    </Field>
                    <Field label="Role">
                      <Input value={e.role} onChange={(ev) => update({ ...e, role: ev.target.value })} />
                    </Field>
                    <Field label="Company" optional>
                      <Input value={e.org} onChange={(ev) => update({ ...e, org: ev.target.value })} />
                    </Field>
                  </div>
                  <Field label="Summary" optional>
                    <Input value={e.summary} onChange={(ev) => update({ ...e, summary: ev.target.value })} />
                  </Field>
                  <label className="row small" style={{ gap: 8 }}>
                    <Switch label="Current role" checked={e.current} onChange={(v) => update({ ...e, current: v })} /> Current role (highlighted on the timeline)
                  </label>
                </div>
                <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => d.set(list.filter((x) => x.id !== e.id))}>
                  Remove {e.role}
                </Button>
              </div>
            </div>
          )}
        </SortableList>
      ) : (
        <div className="panel">
          <Empty icon="history" title="No roles yet">
            Add your work history, or hide the Experience section in Layout.
          </Empty>
        </div>
      )}
      <SaveBar dirty={d.dirty} saving={saving} onDiscard={d.reset} onSave={() => save(list, () => d.commit())} />
    </>
  );
}

/** The hero clock's time zone, picked from the browser's list, with a preview of the time there. */
function TimeZoneField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [zones, setZones] = useState<string[]>([]);
  const [now, setNow] = useState("");
  useEffect(() => {
    try {
      setZones((Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone"));
    } catch {}
  }, []);
  useEffect(() => {
    const tick = () => {
      try {
        setNow(value ? new Intl.DateTimeFormat("en-GB", { timeZone: value, hour: "2-digit", minute: "2-digit", weekday: "short", timeZoneName: "short" }).format(new Date()) : "");
      } catch {
        setNow("");
      }
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [value]);
  const valid = !value || !!now;
  return (
    <Field
      label="Time zone"
      optional
      hint={!valid ? "That isn't a time zone name. Try something like Europe/London." : now ? `The hero clock will show ${now}.` : "Used by the clock in the hero. Leave empty to hide it."}
    >
      <div className="row" style={{ gap: 8 }}>
        <Input value={value} list="tz-list" placeholder="Australia/Melbourne" aria-invalid={!valid || undefined} onChange={(e) => onChange(e.target.value.trim())} style={{ flex: 1 }} />
        <Button size="sm" onClick={() => onChange(Intl.DateTimeFormat().resolvedOptions().timeZone)}>
          Use this device
        </Button>
      </div>
      <datalist id="tz-list">
        {zones.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
    </Field>
  );
}
