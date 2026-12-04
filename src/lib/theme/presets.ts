import type { SectionType, ThemeTokens } from "@/lib/site/schema";

export type PresetLayout = Partial<Record<SectionType, { variant: string; options?: Record<string, string | number | boolean> }>>;

export type ThemePreset = {
  id: string;
  name: string;
  description: string;
  theme: ThemeTokens;
  layout: PresetLayout;
  caseStudy: "editorial" | "docs" | "poster";
  workPage: "index" | "grid";
};

const poster: ThemeTokens = {
  preset: "poster",
  name: "Poster",
  mode: "light",
  allowToggle: true,
  light: { bg: "#FFFFFF", surface: "#F2F2F0", text: "#000000", muted: "#4A4A4A", line: "#000000", accent: "#FFD23F", accentText: "#000000" },
  dark: { bg: "#000000", surface: "#161616", text: "#FFFFFF", muted: "#B8B8B8", line: "#FFFFFF", accent: "#FFD23F", accentText: "#000000" },
  fonts: {
    display: { family: "Sofia Sans Extra Condensed", spec: "wght@1..1000", category: "display", wdth: false },
    body: { family: "Sofia Sans", spec: "wght@1..1000", category: "sans", wdth: false },
    mono: { family: "Martian Mono", spec: "wdth,wght@75..112.5,100..800", category: "mono", wdth: true },
  },
  type: { scale: 1.5, bodySize: 18, lineHeight: 1.55, displayWeight: 900, displayTracking: -0.005, displayLeading: 0.84, displayCase: "uppercase", displayWidth: 100 },
  shape: { radius: 14, border: 2 },
  space: { density: "regular", maxWidth: 1440 },
  motion: { level: "expressive", transition: "wipe", reveal: "mask", smoothScroll: true, cursor: true, magnetic: true, parallax: true },
  darkMode: { fields: "auto", dimImages: true },
  effects: { grain: false, underline: "thick", accentSelection: true },
};

const index: ThemeTokens = {
  preset: "index",
  name: "Index",
  mode: "light",
  allowToggle: true,
  light: { bg: "#E8EAED", surface: "#F7F8F9", text: "#14213A", muted: "#56627A", line: "#C7CDD6", accent: "#2E46F0", accentText: "#FFFFFF" },
  dark: { bg: "#0F1626", surface: "#172036", text: "#E6EAF2", muted: "#9AA6BD", line: "#2A3550", accent: "#8C99FF", accentText: "#0F1626" },
  fonts: {
    display: { family: "Archivo", spec: "wdth,wght@62..125,100..900", category: "sans", wdth: true },
    body: { family: "Archivo", spec: "wdth,wght@62..125,100..900", category: "sans", wdth: true },
    mono: { family: "IBM Plex Mono", spec: "wght@300;400;500;600", category: "mono", wdth: false },
  },
  type: { scale: 1.333, bodySize: 17, lineHeight: 1.6, displayWeight: 650, displayTracking: -0.035, displayLeading: 0.9, displayCase: "none", displayWidth: 112 },
  shape: { radius: 4, border: 1 },
  space: { density: "regular", maxWidth: 1440 },
  motion: { level: "expressive", transition: "curtain", reveal: "mask", smoothScroll: true, cursor: true, magnetic: false, parallax: true },
  darkMode: { fields: "dim", dimImages: true },
  effects: { grain: false, underline: "thin", accentSelection: true },
};

const workbench: ThemeTokens = {
  preset: "workbench",
  name: "Workbench",
  mode: "dark",
  allowToggle: true,
  light: { bg: "#F5F5F8", surface: "#FFFFFF", text: "#1A1D24", muted: "#5B6172", line: "#DEE0E7", accent: "#5B47E0", accentText: "#FFFFFF" },
  dark: { bg: "#1A1D24", surface: "#22262F", text: "#E8EAF0", muted: "#A1A8B8", line: "#343A48", accent: "#BDB0FF", accentText: "#1A1D24" },
  fonts: {
    display: { family: "Funnel Display", spec: "wght@300..800", category: "display", wdth: false },
    body: { family: "Funnel Sans", spec: "wght@300..800", category: "sans", wdth: false },
    mono: { family: "Geist Mono", spec: "wght@100..900", category: "mono", wdth: false },
  },
  type: { scale: 1.3, bodySize: 17, lineHeight: 1.6, displayWeight: 500, displayTracking: -0.03, displayLeading: 1.04, displayCase: "none", displayWidth: 100 },
  shape: { radius: 14, border: 1 },
  space: { density: "regular", maxWidth: 1240 },
  motion: { level: "subtle", transition: "fade", reveal: "rise", smoothScroll: false, cursor: false, magnetic: true, parallax: false },
  darkMode: { fields: "dim", dimImages: false },
  effects: { grain: false, underline: "thin", accentSelection: true },
};

const riso: ThemeTokens = {
  preset: "riso",
  name: "Riso",
  mode: "light",
  allowToggle: true,
  light: { bg: "#F1EEFB", surface: "#FFFFFF", text: "#1B1464", muted: "#4B4588", line: "#1B1464", accent: "#FF4FA3", accentText: "#1B1464" },
  dark: { bg: "#140F3D", surface: "#1E1852", text: "#F1EEFB", muted: "#B7B0E6", line: "#F1EEFB", accent: "#FF6FB5", accentText: "#140F3D" },
  fonts: {
    display: { family: "Unbounded", spec: "wght@200..900", category: "display", wdth: false },
    body: { family: "Figtree", spec: "wght@300..900", category: "sans", wdth: false },
    mono: { family: "Space Mono", spec: "wght@400;700", category: "mono", wdth: false },
  },
  type: { scale: 1.4, bodySize: 18, lineHeight: 1.6, displayWeight: 800, displayTracking: -0.04, displayLeading: 0.95, displayCase: "none", displayWidth: 100 },
  shape: { radius: 24, border: 2 },
  space: { density: "airy", maxWidth: 1320 },
  motion: { level: "expressive", transition: "wipe", reveal: "mask", smoothScroll: true, cursor: true, magnetic: true, parallax: true },
  darkMode: { fields: "dim", dimImages: true },
  effects: { grain: true, underline: "thick", accentSelection: true },
};

export const PRESETS: ThemePreset[] = [
  {
    id: "poster",
    name: "Poster",
    description: "Oversized condensed type, colour fields per project, panels that stack as you scroll.",
    theme: poster,
    layout: {
      hero: { variant: "poster", options: { field: "accent" } },
      work: { variant: "panels" },
      services: { variant: "rows", options: { band: "inverted" } },
      about: { variant: "split" },
      experience: { variant: "table" },
      contact: { variant: "statement", options: { field: "accent" } },
      cta: { variant: "band" },
    },
    caseStudy: "poster",
    workPage: "grid",
  },
  {
    id: "index",
    name: "Index",
    description: "Calm and typographic. The name sweeps from condensed to wide; the work list previews on hover.",
    theme: index,
    layout: {
      hero: { variant: "statement", options: { field: "none" } },
      work: { variant: "index" },
      services: { variant: "columns", options: { band: "none" } },
      about: { variant: "split" },
      experience: { variant: "table" },
      contact: { variant: "statement", options: { field: "none" } },
    },
    caseStudy: "editorial",
    workPage: "index",
  },
  {
    id: "workbench",
    name: "Workbench",
    description: "A dark developer-tool look with a live command menu in the hero and app-window screenshots.",
    theme: workbench,
    layout: {
      hero: { variant: "console", options: { field: "none" } },
      work: { variant: "windows" },
      services: { variant: "panel", options: { band: "none" } },
      about: { variant: "split" },
      experience: { variant: "timeline" },
      contact: { variant: "form", options: { field: "none" } },
    },
    caseStudy: "docs",
    workPage: "grid",
  },
  {
    id: "riso",
    name: "Riso",
    description: "Risograph ink on lavender paper: fluorescent pink, rounded wide display type and a grain texture.",
    theme: riso,
    layout: {
      hero: { variant: "statement", options: { field: "none" } },
      work: { variant: "windows" },
      services: { variant: "columns", options: { band: "surface" } },
      about: { variant: "split" },
      experience: { variant: "timeline" },
      contact: { variant: "statement", options: { field: "accent" } },
    },
    caseStudy: "editorial",
    workPage: "grid",
  },
];

export function getPreset(id: string) {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}
