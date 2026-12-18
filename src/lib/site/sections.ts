import type { Section, SectionType } from "./schema";

export type OptionValue = string | number | boolean;

export type OptionField =
  | { key: string; label: string; kind: "toggle"; default: boolean; help?: string }
  | { key: string; label: string; kind: "text"; default: string; placeholder?: string; help?: string }
  | { key: string; label: string; kind: "textarea"; default: string; placeholder?: string; help?: string }
  | { key: string; label: string; kind: "number"; default: number; min: number; max: number; help?: string }
  | { key: string; label: string; kind: "select"; default: string; choices: { value: string; label: string }[]; help?: string }
  | { key: string; label: string; kind: "color"; default: string; help?: string; showWhen?: { key: string; equals: string } };

export type VariantDef = { id: string; label: string; description: string };

export type SectionDef = {
  type: SectionType;
  label: string;
  description: string;
  repeatable: boolean;
  variants: VariantDef[];
  defaults: { title: string; intro: string; anchor: string; variant: string };
  fields: OptionField[];
};

const fieldChoices = [
  { value: "none", label: "None" },
  { value: "accent", label: "Accent colour" },
  { value: "inverted", label: "Inverted" },
  { value: "custom", label: "Custom colour" },
];

export const SECTION_DEFS: Record<SectionType, SectionDef> = {
  hero: {
    type: "hero",
    label: "Hero",
    description: "Your name, what you do and your availability.",
    repeatable: false,
    variants: [
      { id: "poster", label: "Poster", description: "Your name set edge to edge in huge condensed letters that rise in on load." },
      { id: "statement", label: "Statement", description: "Large name that sweeps from narrow to wide, with an intro and status beside it." },
      { id: "console", label: "Console", description: "Headline on the left, a working command menu on the right." },
    ],
    defaults: { title: "", intro: "", anchor: "top", variant: "poster" },
    fields: [
      { key: "field", label: "Background", kind: "select", default: "accent", choices: fieldChoices },
      { key: "fieldColor", label: "Custom background", kind: "color", default: "#FFD23F", showWhen: { key: "field", equals: "custom" } },
      { key: "showIntro", label: "Show intro", kind: "toggle", default: true },
      { key: "showAvailability", label: "Show availability", kind: "toggle", default: true },
      { key: "showLocation", label: "Show location", kind: "toggle", default: true },
      { key: "showClock", label: "Show your local time", kind: "toggle", default: true, help: "A live clock in your time zone, set in Profile." },
      { key: "showScrollCue", label: "Show a scroll cue", kind: "toggle", default: true },
      { key: "primaryLabel", label: "Main button", kind: "text", default: "See the work" },
      { key: "primaryHref", label: "Main button link", kind: "text", default: "#work" },
      { key: "secondaryLabel", label: "Second button", kind: "text", default: "Get in touch", help: "Leave empty to hide" },
      { key: "secondaryHref", label: "Second button link", kind: "text", default: "#contact" },
    ],
  },
  marquee: {
    type: "marquee",
    label: "Marquee",
    description: "A band of words that scrolls endlessly and speeds up as visitors scroll.",
    repeatable: true,
    variants: [
      { id: "solid", label: "Solid", description: "Every word in solid letters." },
      { id: "outline", label: "Outline", description: "Alternates solid and outlined words." },
    ],
    defaults: { title: "", intro: "", anchor: "", variant: "solid" },
    fields: [
      { key: "items", label: "Words", kind: "textarea", default: "TypeScript, Next.js, PostgreSQL, Redis, React Native, Node, Design systems, Offline-first", help: "Separate with commas." },
      { key: "separator", label: "Between words", kind: "select", default: "star", choices: [{ value: "star", label: "Star" }, { value: "dot", label: "Dot" }, { value: "slash", label: "Slash" }, { value: "plus", label: "Plus" }] },
      { key: "size", label: "Size", kind: "select", default: "large", choices: [{ value: "medium", label: "Medium" }, { value: "large", label: "Large" }, { value: "huge", label: "Huge" }] },
      { key: "speed", label: "Speed", kind: "number", default: 60, min: 10, max: 240, help: "Pixels per second at rest." },
      { key: "direction", label: "Direction", kind: "select", default: "left", choices: [{ value: "left", label: "To the left" }, { value: "right", label: "To the right" }] },
      { key: "field", label: "Background", kind: "select", default: "inverted", choices: fieldChoices },
      { key: "fieldColor", label: "Custom background", kind: "color", default: "#FFD23F", showWhen: { key: "field", equals: "custom" } },
      { key: "scrollBoost", label: "Speed up while scrolling", kind: "toggle", default: true },
    ],
  },
  numbers: {
    type: "numbers",
    label: "Numbers",
    description: "Your best results, set huge. They count up as they scroll into view.",
    repeatable: true,
    variants: [{ id: "band", label: "Band", description: "Up to four figures in a row, each with a line about it." }],
    defaults: { title: "", intro: "", anchor: "", variant: "band" },
    fields: [
      { key: "items", label: "Figures", kind: "textarea", default: "40% | faster page loads\n12 | projects shipped", help: "One per line: the figure, a | and what it means. Use real results only." },
      { key: "countUp", label: "Count up from zero", kind: "toggle", default: true },
      { key: "field", label: "Background", kind: "select", default: "none", choices: fieldChoices },
      { key: "fieldColor", label: "Custom background", kind: "color", default: "#FFD23F", showWhen: { key: "field", equals: "custom" } },
    ],
  },
  work: {
    type: "work",
    label: "Selected work",
    description: "Your projects, linking to their case studies.",
    repeatable: false,
    variants: [
      { id: "panels", label: "Stacked panels", description: "Each project is a full-width colour panel; panels slide over each other as you scroll." },
      { id: "index", label: "Index list", description: "A typographic list; hovering a row swaps in a preview of that project." },
      { id: "windows", label: "App windows", description: "A large featured project and a grid of screenshots in window frames." },
    ],
    defaults: { title: "Selected work", intro: "Projects from the last few years, each with a write-up of what I built and why.", anchor: "work", variant: "panels" },
    fields: [
      { key: "limit", label: "Projects to show", kind: "number", default: 4, min: 1, max: 24 },
      { key: "onlyFeatured", label: "Only featured projects", kind: "toggle", default: true },
      { key: "showAllLink", label: "Link to all work", kind: "toggle", default: true },
      { key: "allLinkLabel", label: "Link label", kind: "text", default: "See all work" },
    ],
  },
  notes: {
    type: "notes",
    label: "Notes",
    description: "Your latest writing, newest first. Hidden until you publish a note.",
    repeatable: false,
    variants: [
      { id: "list", label: "List", description: "Date, title and a line about each note, in rows." },
      { id: "cards", label: "Cards", description: "Cards with cover images, in a grid." },
    ],
    defaults: { title: "Writing", intro: "Short notes on things I've built, broken and learned.", anchor: "notes", variant: "list" },
    fields: [
      { key: "limit", label: "Notes to show", kind: "number", default: 3, min: 1, max: 12 },
      { key: "showAllLink", label: "Link to all notes", kind: "toggle", default: true },
      { key: "allLinkLabel", label: "Link label", kind: "text", default: "Read all notes" },
    ],
  },
  services: {
    type: "services",
    label: "Services",
    description: "What you offer, with terms and availability for each.",
    repeatable: false,
    variants: [
      { id: "rows", label: "Big rows", description: "Each service is a huge headline row; hovering lights it up." },
      { id: "columns", label: "Columns", description: "Three quiet columns with a rule above each." },
      { id: "panel", label: "Settings panel", description: "A product-style list with an open or waitlist badge per service." },
    ],
    defaults: { title: "Services", intro: "I work with small product teams and operations-heavy businesses, usually for three to six months at a time.", anchor: "services", variant: "rows" },
    fields: [
      { key: "band", label: "Background", kind: "select", default: "inverted", choices: [{ value: "none", label: "None" }, { value: "surface", label: "Surface" }, { value: "inverted", label: "Inverted" }, { value: "accent", label: "Accent colour" }] },
      { key: "showStatus", label: "Show open / waitlist status", kind: "toggle", default: true },
      { key: "showTerms", label: "Show terms", kind: "toggle", default: true },
      { key: "showAvailability", label: "Show next opening", kind: "toggle", default: true },
      { key: "ctaLabel", label: "Button", kind: "text", default: "Start a project" },
      { key: "ctaHref", label: "Button link", kind: "text", default: "#contact" },
    ],
  },
  about: {
    type: "about",
    label: "About",
    description: "Portrait and bio.",
    repeatable: false,
    variants: [
      { id: "split", label: "Portrait and bio", description: "Portrait on the left, bio on the right." },
      { id: "statement", label: "Statement", description: "The first paragraph set large, the rest beneath it." },
    ],
    defaults: { title: "About", intro: "", anchor: "about", variant: "split" },
    fields: [
      { key: "showPortrait", label: "Show portrait", kind: "toggle", default: true },
      { key: "showSocials", label: "Show links", kind: "toggle", default: true },
      { key: "showCv", label: "Show CV download", kind: "toggle", default: true },
    ],
  },
  experience: {
    type: "experience",
    label: "Experience",
    description: "Your work history, newest first.",
    repeatable: false,
    variants: [
      { id: "table", label: "Table", description: "Years, role and summary in aligned columns." },
      { id: "timeline", label: "Timeline", description: "A vertical line with a node per role." },
    ],
    defaults: { title: "Experience", intro: "", anchor: "experience", variant: "table" },
    fields: [{ key: "showSummary", label: "Show summaries", kind: "toggle", default: true }],
  },
  skills: {
    type: "skills",
    label: "Skills",
    description: "What you work with, in groups. Skills your projects use link to those projects.",
    repeatable: false,
    variants: [{ id: "rows", label: "Rows", description: "A row per group, with a chip for each skill." }],
    defaults: { title: "Skills", intro: "A number shows how many projects here use that skill. Select it to see them.", anchor: "skills", variant: "rows" },
    fields: [
      { key: "groups", label: "Skills", kind: "textarea", default: "Languages: TypeScript, JavaScript\nDatabases: PostgreSQL", help: "One group per line: its name, a colon, then skills separated by commas." },
      { key: "linkProjects", label: "Link skills to projects", kind: "toggle", default: true, help: "Matches each skill against the Stack of your published projects." },
      { key: "band", label: "Background", kind: "select", default: "none", choices: [{ value: "none", label: "None" }, { value: "surface", label: "Surface" }, { value: "inverted", label: "Inverted" }] },
    ],
  },
  contact: {
    type: "contact",
    label: "Contact",
    description: "Email, booking link and the contact form.",
    repeatable: false,
    variants: [
      { id: "statement", label: "Big email", description: "Your email address set huge, with the form beneath." },
      { id: "form", label: "Form panel", description: "Text on the left, a contact form on the right." },
    ],
    defaults: { title: "Have something that needs building?", intro: "Tell me what it is and when you need it. I reply within two working days.", anchor: "contact", variant: "statement" },
    fields: [
      { key: "field", label: "Background", kind: "select", default: "accent", choices: fieldChoices },
      { key: "fieldColor", label: "Custom background", kind: "color", default: "#FFD23F", showWhen: { key: "field", equals: "custom" } },
      { key: "showForm", label: "Show contact form", kind: "toggle", default: true },
      { key: "showEmail", label: "Show email address", kind: "toggle", default: true },
    ],
  },
  text: {
    type: "text",
    label: "Text",
    description: "A heading and a few paragraphs. Add as many as you like.",
    repeatable: true,
    variants: [
      { id: "plain", label: "Plain", description: "Heading beside body text." },
      { id: "large", label: "Large", description: "Body text set big, like a statement." },
    ],
    defaults: { title: "A note", intro: "", anchor: "", variant: "plain" },
    fields: [
      { key: "body", label: "Body", kind: "textarea", default: "Write something here. Leave a blank line between paragraphs.", help: "Supports **bold**, _italic_, `code` and [links](https://example.com)." },
      { key: "band", label: "Background", kind: "select", default: "none", choices: [{ value: "none", label: "None" }, { value: "surface", label: "Surface" }, { value: "inverted", label: "Inverted" }] },
    ],
  },
  cta: {
    type: "cta",
    label: "Call to action",
    description: "A bold band with one button.",
    repeatable: true,
    variants: [{ id: "band", label: "Band", description: "Full-width band with a heading and a button." }],
    defaults: { title: "Booking work from February 2027", intro: "", anchor: "", variant: "band" },
    fields: [
      { key: "field", label: "Background", kind: "select", default: "accent", choices: fieldChoices },
      { key: "fieldColor", label: "Custom background", kind: "color", default: "#2142D9", showWhen: { key: "field", equals: "custom" } },
      { key: "buttonLabel", label: "Button", kind: "text", default: "Start a project" },
      { key: "buttonHref", label: "Button link", kind: "text", default: "#contact" },
    ],
  },
};

export function sectionOption<T extends OptionValue>(section: Section, key: string): T {
  const def = SECTION_DEFS[section.type].fields.find((f) => f.key === key);
  const value = section.options[key];
  if (value === undefined || value === null) return (def?.default ?? "") as T;
  return value as T;
}

export function newSectionId(type: SectionType) {
  return `${type}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSection(type: SectionType, variant?: string): Section {
  const def = SECTION_DEFS[type];
  const options: Record<string, OptionValue> = {};
  for (const f of def.fields) options[f.key] = f.default;
  return {
    id: newSectionId(type),
    type,
    visible: true,
    variant: variant ?? def.defaults.variant,
    anchor: def.defaults.anchor,
    title: def.defaults.title,
    intro: def.defaults.intro,
    options,
  };
}
