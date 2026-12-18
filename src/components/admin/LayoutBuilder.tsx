"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSitePart } from "@/app/admin/actions/site";
import { Icon, type IconName } from "@/components/Icon";
import type { SiteData, Section, SectionType } from "@/lib/site/schema";
import { SECTION_DEFS, createSection, type OptionField } from "@/lib/site/sections";
import { LivePreview } from "./LivePreview";
import { SortableList } from "./Sortable";
import { useToast } from "./Toaster";
import { Button, ColorField, Field, Input, Menu, PageHeader, Select, SaveBar, Switch, Tabs, Textarea, ToggleRow, useDraft } from "./ui";
import { VariantThumb } from "./VariantThumb";

type Parts = Pick<SiteData, "sections" | "nav" | "footer" | "caseStudy" | "workPage">;
type Tab = "home" | "nav" | "case" | "work" | "footer";

const SECTION_ICON: Record<SectionType, IconName> = {
  hero: "type",
  marquee: "flow",
  numbers: "chart",
  work: "folder",
  services: "briefcase",
  about: "user",
  experience: "history",
  skills: "layers",
  notes: "pencil",
  contact: "mail",
  text: "text",
  cta: "send",
};

function OptionInput({ field, value, onChange }: { field: OptionField; value: string | number | boolean | undefined; onChange: (v: string | number | boolean) => void }) {
  const v = value ?? field.default;
  switch (field.kind) {
    case "toggle":
      return <ToggleRow title={field.label} hint={field.help} checked={!!v} onChange={onChange} />;
    case "number":
      return (
        <Field label={field.label} hint={field.help}>
          <Input type="number" min={field.min} max={field.max} value={Number(v)} onChange={(e) => onChange(Math.max(field.min, Math.min(field.max, Number(e.target.value) || field.min)))} style={{ width: 120 }} />
        </Field>
      );
    case "select":
      return (
        <Field label={field.label} hint={field.help}>
          <Select options={field.choices} value={String(v)} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    case "color":
      return (
        <Field label={field.label} hint={field.help}>
          <ColorField label={field.label} value={String(v)} onChange={onChange} />
        </Field>
      );
    case "textarea":
      return (
        <Field label={field.label} hint={field.help}>
          <Textarea value={String(v)} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} rows={5} />
        </Field>
      );
    default:
      return (
        <Field label={field.label} hint={field.help}>
          <Input value={String(v)} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
  }
}

function SectionCard({
  section,
  handle,
  open,
  onToggleOpen,
  onChange,
  onRemove,
  onDuplicate,
  onLocate,
}: {
  section: Section;
  handle: React.ReactNode;
  open: boolean;
  onToggleOpen: () => void;
  onChange: (s: Section) => void;
  onRemove: () => void;
  onDuplicate?: () => void;
  onLocate: () => void;
}) {
  const def = SECTION_DEFS[section.type];
  const variant = def.variants.find((v) => v.id === section.variant) ?? def.variants[0];
  const setOpt = (k: string, v: string | number | boolean) => onChange({ ...section, options: { ...section.options, [k]: v } });
  const toggles = def.fields.filter((f) => f.kind === "toggle");
  const others = def.fields.filter((f) => f.kind !== "toggle" && (!("showWhen" in f) || !f.showWhen || String(section.options[f.showWhen.key] ?? "") === f.showWhen.equals));

  return (
    <div className={`card-item sec-card ${open ? "is-open" : ""} ${section.visible ? "" : "is-hidden"}`}>
      <div className="card-item-head">
        {handle}
        <span className="sec-ico">
          <Icon name={SECTION_ICON[section.type]} size={16} />
        </span>
        <button type="button" onClick={onToggleOpen} style={{ all: "unset", flex: 1, minWidth: 0, cursor: "pointer" }} aria-expanded={open}>
          <h3>{section.title || def.label}</h3>
          <span className="sub">
            {def.label}, {variant.label.toLowerCase()}
          </span>
        </button>
        <Button size="sm" variant="ghost" iconOnly icon="focus" onClick={onLocate} title="Show in preview">
          Show in preview
        </Button>
        <Switch checked={section.visible} onChange={(v) => onChange({ ...section, visible: v })} label={section.visible ? "Hide section" : "Show section"} />
        <Menu
          trigger={(p) => (
            <Button size="sm" variant="ghost" iconOnly icon="more" {...p}>
              More actions
            </Button>
          )}
        >
          {(close) => (
            <>
              {onDuplicate && (
                <button type="button" onClick={() => { onDuplicate(); close(); }}>
                  <Icon name="copy" size={16} /> Duplicate
                </button>
              )}
              <button type="button" className="danger" onClick={() => { onRemove(); close(); }}>
                <Icon name="trash" size={16} /> Remove section
              </button>
            </>
          )}
        </Menu>
        <Button size="sm" variant="ghost" iconOnly icon="chevronDown" className="chev" onClick={onToggleOpen}>
          {open ? "Collapse" : "Expand"}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.9, 0.1, 1] }} style={{ overflow: "hidden" }}>
            <div className="card-item-body stack">
              {def.variants.length > 1 && (
                <div className="f">
                  <span className="f-label">Layout</span>
                  <div className="variants">
                    {def.variants.map((v) => (
                      <button key={v.id} type="button" className={`variant ${v.id === section.variant ? "is-on" : ""}`} onClick={() => onChange({ ...section, variant: v.id })} aria-pressed={v.id === section.variant} title={v.description}>
                        <VariantThumb id={`${section.type}/${v.id}`} />
                        <b>{v.label}</b>
                      </button>
                    ))}
                  </div>
                  <p className="f-hint">{variant.description}</p>
                </div>
              )}
              {section.type !== "hero" && (
                <div className="fields">
                  <Field label="Heading" optional>
                    <Input value={section.title} onChange={(e) => onChange({ ...section, title: e.target.value })} />
                  </Field>
                  {section.type !== "text" && (
                    <Field label="Intro" optional>
                      <Textarea value={section.intro} rows={2} onChange={(e) => onChange({ ...section, intro: e.target.value })} />
                    </Field>
                  )}
                </div>
              )}
              {others.map((f) => (
                <OptionInput key={f.key} field={f} value={section.options[f.key]} onChange={(v) => setOpt(f.key, v)} />
              ))}
              {toggles.length > 0 && (
                <div>
                  {toggles.map((f) => (
                    <OptionInput key={f.key} field={f} value={section.options[f.key]} onChange={(v) => setOpt(f.key, v)} />
                  ))}
                </div>
              )}
              <Field label="Link anchor" hint="Lets navigation links jump here, for example #work." optional>
                <div className="in-group">
                  <span className="in-affix">#</span>
                  <Input value={section.anchor} onChange={(e) => onChange({ ...section, anchor: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
                </div>
              </Field>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function LayoutBuilder({ initial, pages, theme }: { initial: Parts; pages: { label: string; path: string }[]; theme: SiteData["theme"] }) {
  const d = useDraft(initial);
  const v = d.value;
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("home");
  const [open, setOpen] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [reloadKey, setReloadKey] = useState(0);
  const [locate, setLocate] = useState<{ anchor: string; n: number } | null>(null);

  const setSections = (sections: Section[]) => d.set({ ...v, sections });
  const updateSection = (s: Section) => setSections(v.sections.map((x) => (x.id === s.id ? s : x)));
  const present = new Set(v.sections.map((s) => s.type));
  const anchors = v.sections.filter((s) => s.anchor).map((s) => `#${s.anchor}`);

  const save = () =>
    startSave(async () => {
      const keys = (Object.keys(v) as (keyof Parts)[]).filter((k) => JSON.stringify(v[k]) !== JSON.stringify(d.base[k]));
      for (const k of keys) {
        const r = await saveSitePart(k, v[k] as never);
        if (!r.ok) return toast.error("Couldn't save the layout", r.error);
      }
      d.commit();
      setReloadKey((n) => n + 1);
      toast.ok("Layout saved", "It's in your unpublished changes.");
      router.refresh();
    });

  return (
    <div className="split">
      <div className="split-left">
        <PageHeader title="Layout" description="Arrange your home page, navigation and case studies. Drag sections to reorder them." />
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "home", label: "Home page" },
            { value: "nav", label: "Navigation" },
            { value: "case", label: "Case studies" },
            { value: "work", label: "Work page" },
            { value: "footer", label: "Footer" },
          ]}
        />

        {tab === "home" && (
          <div className="stack">
            <SortableList items={v.sections} onReorder={setSections} className="stack" as="div">
              {(s, handle) => (
                <div style={{ marginBottom: 10 }}>
                  <SectionCard
                    section={s}
                    handle={handle}
                    open={open === s.id}
                    onToggleOpen={() => setOpen(open === s.id ? null : s.id)}
                    onChange={updateSection}
                    onRemove={() => setSections(v.sections.filter((x) => x.id !== s.id))}
                    onDuplicate={SECTION_DEFS[s.type].repeatable ? () => setSections([...v.sections, { ...s, id: createSection(s.type).id, anchor: "" }]) : undefined}
                    onLocate={() => s.anchor && setLocate({ anchor: s.anchor, n: Date.now() })}
                  />
                </div>
              )}
            </SortableList>
            <Menu
              align="start"
              width={360}
              trigger={(p) => (
                <button type="button" className="add-block" {...p}>
                  <Icon name="plus" size={16} /> Add a section
                </button>
              )}
            >
              {(close) => (
                <>
                  {(Object.keys(SECTION_DEFS) as SectionType[]).map((type) => {
                    const def = SECTION_DEFS[type];
                    const disabled = !def.repeatable && present.has(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={disabled}
                        style={{ height: "auto", padding: "8px 10px", alignItems: "flex-start", opacity: disabled ? 0.45 : 1 }}
                        onClick={() => {
                          const s = createSection(type);
                          setSections([...v.sections, s]);
                          setOpen(s.id);
                          close();
                        }}
                      >
                        <span className="sec-ico" style={{ width: 28, height: 28 }}>
                          <Icon name={SECTION_ICON[type]} size={15} />
                        </span>
                        <span>
                          <strong style={{ display: "block", fontWeight: 600 }}>{def.label}</strong>
                          <span className="muted small">{disabled ? "Already on the page" : def.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </Menu>
          </div>
        )}

        {tab === "nav" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label" style={{ marginBottom: 10 }}>
                Links
              </p>
              <datalist id="nav-targets">
                {[...anchors, "/work"].map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
              <SortableList items={v.nav.items} onReorder={(items) => d.set({ ...v, nav: { ...v.nav, items } })} className="stack" as="div">
                {(item, handle) => (
                  <div className="row" style={{ marginBottom: 8 }}>
                    {handle}
                    <Input value={item.label} aria-label="Link label" onChange={(e) => d.set({ ...v, nav: { ...v.nav, items: v.nav.items.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x)) } })} style={{ flex: 1 }} />
                    <Input value={item.href} aria-label="Link target" list="nav-targets" onChange={(e) => d.set({ ...v, nav: { ...v.nav, items: v.nav.items.map((x) => (x.id === item.id ? { ...x, href: e.target.value } : x)) } })} style={{ flex: 1 }} />
                    <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => d.set({ ...v, nav: { ...v.nav, items: v.nav.items.filter((x) => x.id !== item.id) } })}>
                      Remove {item.label}
                    </Button>
                  </div>
                )}
              </SortableList>
              <Button size="sm" icon="plus" disabled={v.nav.items.length >= 8} onClick={() => d.set({ ...v, nav: { ...v.nav, items: [...v.nav.items, { id: Math.random().toString(36).slice(2, 8), label: "New link", href: "#" }] } })}>
                Add link
              </Button>
              <p className="f-hint" style={{ marginTop: 10 }}>
                Use a section anchor like #about, a page like /work, or a full web address.
              </p>
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Search menu" hint="A search button that finds projects, pages and actions. Ctrl K opens it too, or ⌘K on a Mac." checked={v.nav.showCommandMenu} onChange={(x) => d.set({ ...v, nav: { ...v.nav, showCommandMenu: x } })} />
              <ToggleRow title="Light/dark button" hint={theme.allowToggle ? "Only shows when visitors are allowed to switch." : "Turn on visitor switching in Theme to use this."} checked={v.nav.showThemeToggle} onChange={(x) => d.set({ ...v, nav: { ...v.nav, showThemeToggle: x } })} />
              <ToggleRow title="Stick to the top" hint="The navigation stays visible as visitors scroll." checked={v.nav.sticky} onChange={(x) => d.set({ ...v, nav: { ...v.nav, sticky: x } })} />
              <ToggleRow title="Button in navigation" hint="A highlighted call to action at the end of the links." checked={v.nav.cta.show} onChange={(x) => d.set({ ...v, nav: { ...v.nav, cta: { ...v.nav.cta, show: x } } })} />
              {v.nav.cta.show && (
                <div className="fields-2" style={{ paddingBottom: 14 }}>
                  <Field label="Button label">
                    <Input value={v.nav.cta.label} onChange={(e) => d.set({ ...v, nav: { ...v.nav, cta: { ...v.nav.cta, label: e.target.value } } })} />
                  </Field>
                  <Field label="Button link">
                    <Input value={v.nav.cta.href} list="nav-targets" onChange={(e) => d.set({ ...v, nav: { ...v.nav, cta: { ...v.nav.cta, href: e.target.value } } })} />
                  </Field>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "case" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label" style={{ marginBottom: 10 }}>
                Case study layout
              </p>
              <div className="variants">
                {(
                  [
                    ["editorial", "Editorial", "Big title, side headings, calm reading."],
                    ["docs", "Docs", "Breadcrumb, contents list that follows you, app-window cover."],
                    ["poster", "Poster", "Header in the project's colour, giant title, cover that overlaps."],
                  ] as const
                ).map(([id, label, desc]) => (
                  <button key={id} type="button" className={`variant ${v.caseStudy.variant === id ? "is-on" : ""}`} title={desc} onClick={() => d.set({ ...v, caseStudy: { ...v.caseStudy, variant: id } })}>
                    <VariantThumb id={`case/${id}`} />
                    <b>{label}</b>
                  </button>
                ))}
              </div>
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Project details" hint="Role, client, timeline, team and stack." checked={v.caseStudy.showMeta} onChange={(x) => d.set({ ...v, caseStudy: { ...v.caseStudy, showMeta: x } })} />
              <ToggleRow title="Contents list" hint="Shown in the Docs layout, built from your headings." checked={v.caseStudy.showToc} onChange={(x) => d.set({ ...v, caseStudy: { ...v.caseStudy, showToc: x } })} />
              <ToggleRow title="Next project link" hint="A large link to the next project at the end." checked={v.caseStudy.showNext} onChange={(x) => d.set({ ...v, caseStudy: { ...v.caseStudy, showNext: x } })} />
            </div>
          </div>
        )}

        {tab === "work" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <div className="fields">
                <Field label="Title">
                  <Input value={v.workPage.title} onChange={(e) => d.set({ ...v, workPage: { ...v.workPage, title: e.target.value } })} />
                </Field>
                <Field label="Intro" optional>
                  <Textarea rows={2} value={v.workPage.intro} onChange={(e) => d.set({ ...v, workPage: { ...v.workPage, intro: e.target.value } })} />
                </Field>
                <div className="f">
                  <span className="f-label">Layout</span>
                  <div className="variants">
                    {(
                      [
                        ["grid", "Colour grid"],
                        ["index", "Index list"],
                      ] as const
                    ).map(([id, label]) => (
                      <button key={id} type="button" className={`variant ${v.workPage.variant === id ? "is-on" : ""}`} onClick={() => d.set({ ...v, workPage: { ...v.workPage, variant: id } })}>
                        <VariantThumb id={`workpage/${id}`} />
                        <b>{label}</b>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Filters" hint="Let visitors filter projects by tag and technology." checked={v.workPage.showFilters} onChange={(x) => d.set({ ...v, workPage: { ...v.workPage, showFilters: x } })} />
            </div>
          </div>
        )}

        {tab === "footer" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <Field label="Footer note" optional hint="Shown after your name and the year.">
                <Input value={v.footer.note} onChange={(e) => d.set({ ...v, footer: { ...v.footer, note: e.target.value } })} />
              </Field>
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Social links" hint="From your profile." checked={v.footer.showSocials} onChange={(x) => d.set({ ...v, footer: { ...v.footer, showSocials: x } })} />
              <ToggleRow title="Back to top link" checked={v.footer.showBackToTop} onChange={(x) => d.set({ ...v, footer: { ...v.footer, showBackToTop: x } })} />
            </div>
            <div className="panel" style={{ padding: "4px 16px 16px" }}>
              <ToggleRow
                title="Big name sign-off"
                hint="Your name set edge to edge above the footer line. Its letters rise in as visitors reach the bottom."
                checked={v.footer.bigName}
                onChange={(x) => d.set({ ...v, footer: { ...v.footer, bigName: x } })}
              />
              {v.footer.bigName && (
                <Field label="Sign-off text" optional hint="Leave empty to use your name. Short words work best.">
                  <Input value={v.footer.bigNameText} maxLength={60} placeholder="Your name" onChange={(e) => d.set({ ...v, footer: { ...v.footer, bigNameText: e.target.value } })} />
                </Field>
              )}
            </div>
          </div>
        )}
      </div>

      <LivePreview pages={pages} reloadKey={reloadKey} scrollTo={locate} initialMode={theme.mode === "dark" ? "dark" : "light"} />
      <SaveBar dirty={d.dirty} saving={saving} onSave={save} onDiscard={d.reset} label="Unsaved layout changes" />
    </div>
  );
}
