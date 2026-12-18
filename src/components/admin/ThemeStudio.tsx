"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { applyPreset, deleteCustomTheme, saveCustomTheme, saveSitePart } from "@/app/admin/actions/site";
import { Icon } from "@/components/Icon";
import { contrast, mix, readableOn } from "@/lib/color";
import type { FontChoice, Palette, ThemeTokens } from "@/lib/site/schema";
import { FONT_CATALOG, fontStack, googleFontsHref } from "@/lib/theme/fonts";
import { PRESETS } from "@/lib/theme/presets";
import { LivePreview } from "./LivePreview";
import { useToast } from "./Toaster";
import { Button, ColorField, Dialog, Field, Input, PageHeader, Range, SaveBar, Segmented, Tabs, ToggleRow, useDraft } from "./ui";

type SavedTheme = { id: string; name: string; tokens: ThemeTokens; createdAt: string };
type Tab = "presets" | "colours" | "type" | "shape" | "motion";

const TOKEN_INFO: Record<keyof Palette, { label: string; hint: string; against?: keyof Palette }> = {
  bg: { label: "Background", hint: "The page itself" },
  surface: { label: "Surface", hint: "Panels, cards and image mats" },
  text: { label: "Text", hint: "Headings and body copy", against: "bg" },
  muted: { label: "Secondary text", hint: "Captions, meta and descriptions", against: "bg" },
  line: { label: "Lines", hint: "Rules, borders and dividers" },
  accent: { label: "Accent", hint: "Buttons, colour fields and highlights" },
  accentText: { label: "Text on accent", hint: "Anything set on the accent colour", against: "accent" },
};
const PALETTE_KEYS = Object.keys(TOKEN_INFO) as (keyof Palette)[];

const ACCENTS = ["#FFD23F", "#2E46F0", "#FF4FA3", "#BDB0FF", "#1E9B76", "#EF5B3B", "#0E8A7A", "#14213A"];

function deriveDark(l: Palette): Palette {
  const bg = mix(l.text, "#000000", 0.55);
  const text = mix(l.bg, "#FFFFFF", 0.65);
  const accent = contrast(l.accent, bg) < 3 ? mix(l.accent, "#FFFFFF", 0.4) : l.accent;
  return { bg, surface: mix(bg, "#FFFFFF", 0.07), text, muted: mix(text, bg, 0.32), line: mix(text, bg, 0.78), accent, accentText: readableOn(accent) };
}

function PresetArt({ t }: { t: ThemeTokens }) {
  const p = t.mode === "dark" ? t.dark : t.light;
  return (
    <span className="preset-art" style={{ background: p.bg, color: p.text }}>
      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <b style={{ fontFamily: fontStack(t.fonts.display), fontWeight: t.type.displayWeight, letterSpacing: `${t.type.displayTracking}em`, textTransform: t.type.displayCase }}>Aa</b>
        <span style={{ width: 26, height: 26, borderRadius: Math.min(13, t.shape.radius), background: p.accent }} />
      </span>
      <span>
        <span className="bars">
          <i style={{ width: "46%", background: p.text }} />
          <i style={{ width: "22%", background: p.muted, opacity: 0.6 }} />
        </span>
        <small style={{ fontFamily: fontStack(t.fonts.body), marginTop: 6 }}>{t.fonts.display.family}</small>
      </span>
    </span>
  );
}

function FontDialog({ open, onClose, value, onPick, role }: { open: boolean; onClose: () => void; value: FontChoice; onPick: (f: FontChoice) => void; role: "display" | "body" | "mono" }) {
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState({ family: "", spec: "wght@400;700", wdth: false });
  const allowed = role === "mono" ? ["mono"] : role === "body" ? ["sans", "serif"] : ["display", "sans", "serif"];
  const list = FONT_CATALOG.filter((f) => allowed.includes(f.category) && (!q || f.family.toLowerCase().includes(q.toLowerCase())));
  const href = useMemo(() => {
    const base = googleFontsHref(FONT_CATALOG.filter((f) => allowed.includes(f.category)));
    return base ? `${base}&text=${encodeURIComponent("AaBbGgQq0123 ")}` : null;
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onClose={onClose} title={`Choose a ${role} font`} description="Every font here is free from Google Fonts and loads automatically." size="lg">
      {href && open && <link rel="stylesheet" href={href} />}
      <div className="stack">
        <Input placeholder="Search fonts" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search fonts" />
        <div className="font-list">
          {list.map((f) => (
            <button
              key={f.family}
              type="button"
              className={`font-opt ${value.family === f.family ? "is-on" : ""}`}
              onClick={() => {
                onPick({ family: f.family, spec: f.spec, category: f.category, wdth: f.wdth });
                onClose();
              }}
            >
              <b style={{ fontFamily: fontStack(f) }}>AaBbGg 0123</b>
              <span>
                {f.family}
                {f.note ? `, ${f.note.toLowerCase()}` : ""}
              </span>
            </button>
          ))}
        </div>
        <div className="panel" style={{ padding: 14 }}>
          <p className="f-label">Use another Google font</p>
          <p className="f-hint" style={{ marginBottom: 10 }}>
            Type the exact family name from fonts.google.com. The axis spec is optional, for example wght@300..800.
          </p>
          <div className="fields-3">
            <Input placeholder="Family, e.g. Manrope" value={custom.family} onChange={(e) => setCustom({ ...custom, family: e.target.value })} aria-label="Font family" />
            <Input placeholder="wght@400;700" value={custom.spec} onChange={(e) => setCustom({ ...custom, spec: e.target.value })} aria-label="Axis spec" />
            <Button
              disabled={!custom.family.trim()}
              onClick={() => {
                onPick({ family: custom.family.trim(), spec: custom.spec.trim(), category: role === "mono" ? "mono" : role === "display" ? "display" : "sans", wdth: /wdth/.test(custom.spec) });
                onClose();
              }}
            >
              Use this font
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function FontPick({ label, value, onChange, role }: { label: string; value: FontChoice; onChange: (f: FontChoice) => void; role: "display" | "body" | "mono" }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="f">
      <span className="f-label">{label}</span>
      <button type="button" className="font-pick" onClick={() => setOpen(true)}>
        <span className="font-pick-sample" style={{ fontFamily: fontStack(value) }}>
          Aa
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong>{value.family}</strong>
          <span>{value.wdth ? "Variable width" : value.spec || "Regular"}</span>
        </span>
        <Icon name="chevronRight" size={16} />
      </button>
      <FontDialog open={open} onClose={() => setOpen(false)} value={value} onPick={onChange} role={role} />
    </div>
  );
}

function TransitionCard({ id, label, on, onPick }: { id: ThemeTokens["motion"]["transition"]; label: string; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className={`variant ${on ? "is-on" : ""}`} onClick={onPick} aria-pressed={on}>
      <span className="vthumb" style={{ background: "var(--a-sunken)" }}>
        <i style={{ inset: "10px 12px auto", height: 6, width: "50%" }} />
        <i style={{ top: 22, left: 12, height: 4, width: "70%" }} />
        {id !== "none" && <span className={`tr-demo tr-demo--${id}`} />}
      </span>
      <b>{label}</b>
    </button>
  );
}

type DarkFields = ThemeTokens["darkMode"]["fields"];

/** How a coloured band will look in dark mode, drawn with the theme's own dark palette. */
function DarkFieldCard({ id, label, hint, on, onPick, theme }: { id: DarkFields; label: string; hint: string; on: boolean; onPick: () => void; theme: ThemeTokens }) {
  const p = theme.dark;
  const project = "#3E63DD";
  const dim = (c: string) => ({ background: `color-mix(in oklab, ${c} 30%, ${p.bg})`, color: `color-mix(in oklab, ${c} 38%, #fff)` });
  const ink = (c: string) => ({ background: p.bg, color: `color-mix(in oklab, ${c} 72%, #fff)`, boxShadow: `inset 0 1px 0 color-mix(in oklab, ${c} 40%, transparent)` });
  const bands: Record<DarkFields, React.CSSProperties[]> = {
    bright: [{ background: p.accent, color: p.accentText }, { background: p.text, color: p.bg }, { background: project, color: "#fff" }],
    auto: [ink(p.accent), { background: p.surface, color: p.text }, dim(project)],
    dim: [dim(p.accent), dim(p.text), dim(project)],
    ink: [ink(p.accent), ink(p.text), ink(project)],
  };
  return (
    <button type="button" className={`variant ${on ? "is-on" : ""}`} onClick={onPick} aria-pressed={on} title={hint}>
      <span className="dthumb" style={{ background: p.bg }} aria-hidden="true">
        {bands[id].map((s, i) => (
          <span key={i} style={s}>
            {["Hero", "Services", "Project"][i]}
          </span>
        ))}
      </span>
      <b>{label}</b>
    </button>
  );
}

export function ThemeStudio({ initial, saved: savedInitial, pages }: { initial: ThemeTokens; saved: SavedTheme[]; pages: { label: string; path: string }[] }) {
  const d = useDraft(initial);
  const t = d.value;
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("presets");
  const [paletteMode, setPaletteMode] = useState<"light" | "dark">(initial.mode === "dark" ? "dark" : "light");
  const [saving, startSave] = useTransition();
  const [presetDialog, setPresetDialog] = useState<string | null>(null);
  const [withLayout, setWithLayout] = useState(true);
  const [applying, startApply] = useTransition();
  const [saved, setSaved] = useState(savedInitial);
  const [nameOpen, setNameOpen] = useState(false);
  const [themeName, setThemeName] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const setIn = <K extends keyof ThemeTokens>(key: K, patch: Partial<ThemeTokens[K]>) => d.set({ ...t, [key]: { ...(t[key] as object), ...patch } } as ThemeTokens);
  const pal = t[paletteMode];

  const presetFonts = useMemo(() => {
    const href = googleFontsHref(PRESETS.flatMap((p) => [p.theme.fonts.display, p.theme.fonts.body]));
    return href ? `${href}&text=${encodeURIComponent("Aa")}` : null;
  }, []);

  const save = () =>
    startSave(async () => {
      const r = await saveSitePart("theme", t);
      if (!r.ok) return toast.error("Couldn't save the theme", r.error);
      d.commit();
      toast.ok("Theme saved", "It's in your unpublished changes. Publish when you're ready.");
      router.refresh();
    });

  const preset = PRESETS.find((p) => p.id === presetDialog);

  return (
    <div className="split">
      {presetFonts && <link rel="stylesheet" href={presetFonts} />}
      <div className="split-left">
        <PageHeader title="Theme" description="Colours, type, shape and motion. The preview updates as you edit; saving keeps your changes unpublished until you publish." />
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "presets", label: "Presets" },
            { value: "colours", label: "Colours" },
            { value: "type", label: "Type" },
            { value: "shape", label: "Shape" },
            { value: "motion", label: "Motion" },
          ]}
        />

        {tab === "presets" && (
          <div className="stack">
            <div className="presets">
              {PRESETS.map((p) => (
                <button key={p.id} type="button" className={`preset ${t.preset === p.id ? "is-on" : ""}`} onClick={() => setPresetDialog(p.id)}>
                  <PresetArt t={p.theme} />
                  <span className="preset-meta">
                    {p.name}
                    {t.preset === p.id && (
                      <span className="preset-check">
                        <Icon name="check" size={12} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <div>
                  <p className="f-label">Your saved themes</p>
                  <p className="f-hint">Keep variations you like and switch back any time.</p>
                </div>
                <Button size="sm" icon="plus" onClick={() => { setThemeName(`${t.name} variation`); setNameOpen(true); }}>
                  Save current
                </Button>
              </div>
              {saved.length ? (
                <div className="presets">
                  {saved.map((s) => (
                    <div key={s.id} className="preset" style={{ cursor: "default" }}>
                      <button type="button" style={{ all: "unset", display: "block", width: "100%", cursor: "pointer" }} onClick={() => { d.set({ ...s.tokens }); toast.info(`${s.name} loaded`, "Save to keep it."); }}>
                        <PresetArt t={s.tokens} />
                      </button>
                      <span className="preset-meta">
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          iconOnly
                          icon="trash"
                          onClick={async () => {
                            const r = await deleteCustomTheme(s.id);
                            if (r.ok) setSaved((list) => list.filter((x) => x.id !== s.id));
                          }}
                        >
                          Delete {s.name}
                        </Button>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted small">No saved themes yet.</p>
              )}
            </div>
          </div>
        )}

        {tab === "colours" && (
          <div className="stack">
            <div className="panel" style={{ padding: "4px 16px" }}>
              <div className="toggle-row">
                <div>
                  <strong>Default mode</strong>
                  <span className="hint">What visitors see first.</span>
                </div>
                <Segmented
                  label="Default mode"
                  value={t.mode}
                  onChange={(v) => d.set({ ...t, mode: v })}
                  options={[
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                    { value: "system", label: "System" },
                  ]}
                />
              </div>
              <ToggleRow title="Let visitors switch" hint="Shows a light/dark button in the navigation." checked={t.allowToggle} onChange={(v) => d.set({ ...t, allowToggle: v })} />
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label">Coloured bands in dark mode</p>
              <p className="f-hint" style={{ margin: "2px 0 12px" }}>
                Bright accent and project bands can glare on a dark page. Choose how the hero, services, contact and project panels adapt.
              </p>
              <div className="variants">
                {(
                  [
                    ["auto", "Balanced", "Accent bands turn ink-dark with accent text, inverted bands use the surface colour, project colours are deepened."],
                    ["dim", "Deepened", "Every band keeps its colour, mixed down into the dark background."],
                    ["ink", "Ink", "Every band becomes the page background; its colour moves into the text."],
                    ["bright", "Keep bright", "Bands keep their full colour, as in light mode."],
                  ] as const
                ).map(([id, label, hint]) => (
                  <DarkFieldCard key={id} id={id} label={label} hint={hint} theme={t} on={t.darkMode.fields === id} onPick={() => setIn("darkMode", { fields: id })} />
                ))}
              </div>
              <div style={{ marginTop: 6 }}>
                <ToggleRow title="Soften screenshots" hint="Project images are dimmed slightly in dark mode and brighten on hover." checked={t.darkMode.dimImages} onChange={(v) => setIn("darkMode", { dimImages: v })} />
              </div>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <div className="row-between" style={{ marginBottom: 6 }}>
                <Segmented
                  label="Palette"
                  value={paletteMode}
                  onChange={setPaletteMode}
                  options={[
                    { value: "light", label: "Light palette", icon: "sun" },
                    { value: "dark", label: "Dark palette", icon: "moon" },
                  ]}
                />
                {paletteMode === "dark" && (
                  <Button size="sm" variant="ghost" icon="wand" onClick={() => d.set({ ...t, dark: deriveDark(t.light) })}>
                    Generate from light
                  </Button>
                )}
              </div>
              {PALETTE_KEYS.map((k) => (
                <div className="tok" key={k}>
                  <div>
                    <strong>{TOKEN_INFO[k].label}</strong>
                    <span className="hint">{TOKEN_INFO[k].hint}</span>
                  </div>
                  <ColorField
                    label={TOKEN_INFO[k].label}
                    value={pal[k]}
                    against={TOKEN_INFO[k].against ? pal[TOKEN_INFO[k].against!] : undefined}
                    onChange={(v) => d.set({ ...t, [paletteMode]: { ...pal, [k]: v, ...(k === "accent" && contrast(pal.accentText, v) < 4.5 ? { accentText: readableOn(v) } : {}) } })}
                  />
                </div>
              ))}
              <div className="tok">
                <div>
                  <strong>Quick accents</strong>
                  <span className="hint">Text on the accent adjusts automatically.</span>
                </div>
                <div className="swatches">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" style={{ background: c }} aria-label={`Use ${c}`} title={c} onClick={() => d.set({ ...t, [paletteMode]: { ...pal, accent: c, accentText: readableOn(c) } })} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "type" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <div className="fields">
                <FontPick label="Display" role="display" value={t.fonts.display} onChange={(f) => setIn("fonts", { display: f })} />
                <FontPick label="Body" role="body" value={t.fonts.body} onChange={(f) => setIn("fonts", { body: f })} />
                <FontPick label="Code" role="mono" value={t.fonts.mono} onChange={(f) => setIn("fonts", { mono: f })} />
              </div>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label" style={{ marginBottom: 12 }}>
                Headlines
              </p>
              <div className="fields">
                <Field label="Weight">
                  <Range label="Headline weight" value={t.type.displayWeight} min={100} max={1000} step={50} onChange={(v) => setIn("type", { displayWeight: v })} />
                </Field>
                <Field label="Letter spacing">
                  <Range label="Headline letter spacing" value={t.type.displayTracking} min={-0.08} max={0.1} step={0.005} format={(v) => `${v.toFixed(3)}em`} onChange={(v) => setIn("type", { displayTracking: v })} />
                </Field>
                <Field label="Line height">
                  <Range label="Headline line height" value={t.type.displayLeading} min={0.7} max={1.3} step={0.01} format={(v) => v.toFixed(2)} onChange={(v) => setIn("type", { displayLeading: v })} />
                </Field>
                {t.fonts.display.wdth && (
                  <Field label="Width" hint="This font can stretch from narrow to wide.">
                    <Range label="Headline width" value={t.type.displayWidth} min={62} max={125} step={1} format={(v) => `${v}%`} onChange={(v) => setIn("type", { displayWidth: v })} />
                  </Field>
                )}
                <Field label="Case">
                  <Segmented
                    label="Headline case"
                    value={t.type.displayCase}
                    onChange={(v) => setIn("type", { displayCase: v })}
                    options={[
                      { value: "none", label: "As typed" },
                      { value: "uppercase", label: "Uppercase" },
                    ]}
                  />
                </Field>
              </div>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label" style={{ marginBottom: 12 }}>
                Reading
              </p>
              <div className="fields">
                <Field label="Body size">
                  <Range label="Body size" value={t.type.bodySize} min={14} max={22} step={0.5} format={(v) => `${v}px`} onChange={(v) => setIn("type", { bodySize: v })} />
                </Field>
                <Field label="Body line height">
                  <Range label="Body line height" value={t.type.lineHeight} min={1.3} max={1.9} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => setIn("type", { lineHeight: v })} />
                </Field>
                <Field label="Size steps" hint="How much bigger each heading level is than the one below.">
                  <Range label="Type scale" value={t.type.scale} min={1.15} max={1.6} step={0.01} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setIn("type", { scale: v })} />
                </Field>
              </div>
            </div>
          </div>
        )}

        {tab === "shape" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <div className="fields">
                <Field label="Corner radius">
                  <Range label="Corner radius" value={t.shape.radius} min={0} max={32} onChange={(v) => setIn("shape", { radius: v })} format={(v) => `${v}px`} />
                </Field>
                <div className="row" aria-hidden="true">
                  {[0.6, 1, 1.5].map((m) => (
                    <span key={m} style={{ flex: 1, height: 56, borderRadius: t.shape.radius * m, background: "var(--a-sunken)", boxShadow: "inset 0 0 0 1px var(--a-line-2)" }} />
                  ))}
                </div>
                <Field label="Line weight" hint="Borders and rules across the site.">
                  <Range label="Line weight" value={t.shape.border} min={0} max={4} step={0.5} onChange={(v) => setIn("shape", { border: v })} format={(v) => `${v}px`} />
                </Field>
              </div>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <div className="fields">
                <Field label="Spacing between sections">
                  <Segmented
                    full
                    label="Spacing"
                    value={t.space.density}
                    onChange={(v) => setIn("space", { density: v })}
                    options={[
                      { value: "compact", label: "Compact" },
                      { value: "regular", label: "Regular" },
                      { value: "airy", label: "Airy" },
                    ]}
                  />
                </Field>
                <Field label="Content width">
                  <Range label="Content width" value={t.space.maxWidth} min={1040} max={1800} step={20} onChange={(v) => setIn("space", { maxWidth: v })} format={(v) => `${v}px`} />
                </Field>
              </div>
            </div>
          </div>
        )}

        {tab === "motion" && (
          <div className="stack">
            <div className="panel" style={{ padding: 16 }}>
              <Field label="Amount of motion" hint="Visitors who ask their device to reduce motion always get none.">
                <Segmented
                  full
                  label="Motion"
                  value={t.motion.level}
                  onChange={(v) => setIn("motion", { level: v })}
                  options={[
                    { value: "off", label: "Off" },
                    { value: "subtle", label: "Subtle" },
                    { value: "expressive", label: "Expressive" },
                  ]}
                />
              </Field>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <p className="f-label" style={{ marginBottom: 10 }}>
                Page transition
              </p>
              <div className="variants">
                {(
                  [
                    ["none", "None"],
                    ["fade", "Fade"],
                    ["curtain", "Curtain"],
                    ["wipe", "Colour wipe"],
                  ] as const
                ).map(([id, label]) => (
                  <TransitionCard key={id} id={id} label={label} on={t.motion.transition === id} onPick={() => setIn("motion", { transition: id })} />
                ))}
              </div>
              <p className="f-hint" style={{ marginTop: 10 }}>
                The colour wipe and curtain use each project&apos;s colour and show its name when you open a case study.
              </p>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <Field label="Scroll reveals" hint="How headings, rows and images arrive as visitors scroll.">
                <Segmented
                  full
                  label="Scroll reveals"
                  value={t.motion.reveal}
                  onChange={(v) => setIn("motion", { reveal: v })}
                  options={[
                    { value: "none", label: "None" },
                    { value: "fade", label: "Fade" },
                    { value: "rise", label: "Rise" },
                    { value: "mask", label: "Mask" },
                  ]}
                />
              </Field>
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Smooth scrolling" hint="Eases the wheel and trackpad so scrolling glides. Touch scrolling stays native." checked={t.motion.smoothScroll} onChange={(v) => setIn("motion", { smoothScroll: v })} />
              <ToggleRow title="Custom cursor" hint="A cursor that grows over links and labels project previews. Mouse and trackpad only." checked={t.motion.cursor} onChange={(v) => setIn("motion", { cursor: v })} />
              <ToggleRow title="Magnetic buttons" hint="Buttons lean towards the pointer." checked={t.motion.magnetic} onChange={(v) => setIn("motion", { magnetic: v })} />
              <ToggleRow title="Depth and parallax" hint="The hero drifts as you scroll, and project panels stack like cards." checked={t.motion.parallax} onChange={(v) => setIn("motion", { parallax: v })} />
            </div>
            <div className="panel" style={{ padding: "4px 16px" }}>
              <ToggleRow title="Film grain" hint="A light paper texture over the whole site." checked={t.effects.grain} onChange={(v) => setIn("effects", { grain: v })} />
              <ToggleRow title="Accent text selection" hint="Highlighted text uses your accent colour." checked={t.effects.accentSelection} onChange={(v) => setIn("effects", { accentSelection: v })} />
              <div className="toggle-row">
                <div>
                  <strong>Link underlines</strong>
                  <span className="hint">For links inside text.</span>
                </div>
                <Segmented
                  label="Underline"
                  value={t.effects.underline}
                  onChange={(v) => setIn("effects", { underline: v })}
                  options={[
                    { value: "none", label: "On hover" },
                    { value: "thin", label: "Thin" },
                    { value: "thick", label: "Thick" },
                  ]}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <LivePreview theme={t} pages={pages} reloadKey={reloadKey} />
      <SaveBar dirty={d.dirty} saving={saving} onSave={save} onDiscard={d.reset} label="Unsaved theme changes" />

      <Dialog
        open={!!preset}
        onClose={() => setPresetDialog(null)}
        title={preset ? `Use the ${preset.name} preset?` : ""}
        description={preset?.description}
        footer={
          <>
            <Button onClick={() => setPresetDialog(null)}>Cancel</Button>
            <Button
              variant="primary"
              loading={applying}
              onClick={() =>
                startApply(async () => {
                  if (!preset) return;
                  const r = await applyPreset(preset.id, withLayout);
                  if (!r.ok) return toast.error("Couldn't apply the preset", r.error);
                  d.commit(r.data.theme);
                  setPresetDialog(null);
                  setReloadKey((k) => k + 1);
                  toast.ok(`${preset.name} applied`, "Saved as unpublished changes.");
                  router.refresh();
                })
              }
            >
              Use {preset?.name}
            </Button>
          </>
        }
      >
        <ToggleRow title="Also use its section layouts" hint="Switches hero, work, services and contact to the layouts this preset was designed with. Your content stays the same." checked={withLayout} onChange={setWithLayout} />
        {d.dirty && <p className="f-hint">Your unsaved theme edits will be replaced.</p>}
      </Dialog>

      <Dialog
        open={nameOpen}
        onClose={() => setNameOpen(false)}
        title="Save this theme"
        footer={
          <>
            <Button onClick={() => setNameOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={async () => {
                const r = await saveCustomTheme(themeName, t);
                if (!r.ok) return toast.error("Couldn't save", r.error);
                setSaved((list) => [r.data, ...list]);
                setNameOpen(false);
                toast.ok("Theme saved to your library");
              }}
            >
              Save theme
            </Button>
          </>
        }
      >
        <Field label="Name" htmlFor="theme-name">
          <Input id="theme-name" value={themeName} onChange={(e) => setThemeName(e.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}
