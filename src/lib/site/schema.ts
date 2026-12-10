import { z } from "zod";

export const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour, for example #1A2B3C");
const id = z.string().min(1).max(40);
const href = z.string().trim().max(400);

export const PaletteSchema = z.object({
  bg: hex,
  surface: hex,
  text: hex,
  muted: hex,
  line: hex,
  accent: hex,
  accentText: hex,
});
export type Palette = z.infer<typeof PaletteSchema>;
export const PALETTE_KEYS = ["bg", "surface", "text", "muted", "line", "accent", "accentText"] as const;

export const FontSchema = z.object({
  family: z.string().trim().min(1).max(64),
  /** Google Fonts axis spec, the part after the colon: "wght@400..900" or "wdth,wght@62..125,100..900". */
  spec: z.string().max(160),
  category: z.enum(["sans", "serif", "mono", "display"]),
  wdth: z.boolean(),
});
export type FontChoice = z.infer<typeof FontSchema>;

export const ThemeSchema = z.object({
  preset: z.string().max(40),
  name: z.string().max(60),
  mode: z.enum(["light", "dark", "system"]),
  allowToggle: z.boolean(),
  light: PaletteSchema,
  dark: PaletteSchema,
  fonts: z.object({ display: FontSchema, body: FontSchema, mono: FontSchema }),
  type: z.object({
    scale: z.number().min(1.1).max(1.7),
    bodySize: z.number().min(14).max(22),
    lineHeight: z.number().min(1.2).max(2),
    displayWeight: z.number().min(100).max(1000),
    displayTracking: z.number().min(-0.08).max(0.12),
    displayLeading: z.number().min(0.7).max(1.3),
    displayCase: z.enum(["none", "uppercase"]),
    displayWidth: z.number().min(50).max(150),
  }),
  shape: z.object({
    radius: z.number().min(0).max(32),
    border: z.number().min(0).max(4),
  }),
  space: z.object({
    density: z.enum(["compact", "regular", "airy"]),
    maxWidth: z.number().min(960).max(1920),
  }),
  motion: z.object({
    level: z.enum(["off", "subtle", "expressive"]),
    transition: z.enum(["none", "fade", "curtain", "wipe"]),
    /** How sections enter as they scroll into view. */
    reveal: z.enum(["none", "fade", "rise", "mask"]),
    smoothScroll: z.boolean(),
    cursor: z.boolean(),
    magnetic: z.boolean(),
    parallax: z.boolean(),
  }),
  darkMode: z.object({
    /** What coloured bands (hero, project panels, contact) do in dark mode. */
    fields: z.enum(["auto", "bright", "dim", "ink"]),
    dimImages: z.boolean(),
  }),
  effects: z.object({
    grain: z.boolean(),
    underline: z.enum(["none", "thin", "thick"]),
    accentSelection: z.boolean(),
  }),
});
export type ThemeTokens = z.infer<typeof ThemeSchema>;

export const SECTION_TYPES = ["hero", "marquee", "work", "services", "about", "experience", "notes", "contact", "text", "cta"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SectionSchema = z.object({
  id,
  type: z.enum(SECTION_TYPES),
  visible: z.boolean(),
  variant: z.string().max(40),
  anchor: z.string().max(40).regex(/^[a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens"),
  title: z.string().max(160),
  intro: z.string().max(1000),
  options: z.record(z.string(), z.union([z.string().max(6000), z.number(), z.boolean()])),
});
export type Section = z.infer<typeof SectionSchema>;

export const SocialSchema = z.object({ id, label: z.string().trim().min(1).max(40), url: href });

export const ProfileSchema = z.object({
  name: z.string().trim().min(1, "Add your name").max(80),
  role: z.string().max(120),
  headline: z.string().max(260),
  intro: z.string().max(700),
  location: z.string().max(140),
  /** IANA time zone for the live clock, e.g. Australia/Melbourne. */
  timezone: z.string().max(60),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address")]),
  availability: z.object({
    status: z.enum(["open", "limited", "closed"]),
    label: z.string().max(160),
    note: z.string().max(260),
  }),
  bio: z.string().max(6000),
  portraitId: z.string().nullable(),
  cvId: z.string().nullable(),
  socials: z.array(SocialSchema).max(12),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ServiceSchema = z.object({
  id,
  title: z.string().trim().min(1, "Add a title").max(90),
  description: z.string().max(700),
  terms: z.string().max(140),
  status: z.enum(["open", "waitlist", "closed"]),
  note: z.string().max(140),
});
export type Service = z.infer<typeof ServiceSchema>;

export const ExperienceSchema = z.object({
  id,
  period: z.string().max(40),
  role: z.string().trim().min(1, "Add a role").max(100),
  org: z.string().max(100),
  summary: z.string().max(500),
  current: z.boolean(),
});
export type Experience = z.infer<typeof ExperienceSchema>;

export const NavSchema = z.object({
  items: z.array(z.object({ id, label: z.string().trim().min(1).max(30), href })).max(8),
  showCommandMenu: z.boolean(),
  showThemeToggle: z.boolean(),
  sticky: z.boolean(),
  cta: z.object({ show: z.boolean(), label: z.string().max(30), href }),
});
export type NavConfig = z.infer<typeof NavSchema>;

export const FooterSchema = z.object({
  note: z.string().max(240),
  showSocials: z.boolean(),
  showBackToTop: z.boolean(),
  /** A giant sign-off line set in the display font at the very bottom. */
  bigName: z.boolean(),
  bigNameText: z.string().max(60),
});

export const ContactSchema = z.object({
  formTitle: z.string().max(140),
  askTiming: z.boolean(),
  timingOptions: z.array(z.string().trim().min(1).max(40)).max(8),
  askBudget: z.boolean(),
  budgetOptions: z.array(z.string().trim().min(1).max(40)).max(8),
  successMessage: z.string().max(260),
  privacyNote: z.string().max(260),
  bookingLabel: z.string().max(40),
  bookingUrl: href,
});

export const CaseStudySchema = z.object({
  variant: z.enum(["editorial", "docs", "poster"]),
  showToc: z.boolean(),
  showMeta: z.boolean(),
  showNext: z.boolean(),
});

export const WorkPageSchema = z.object({
  title: z.string().max(80),
  intro: z.string().max(500),
  variant: z.enum(["index", "grid"]),
  showFilters: z.boolean(),
});

export const SeoSchema = z.object({
  siteName: z.string().max(80),
  titleTemplate: z.string().max(80).refine((v) => v.includes("%s"), "Include %s where the page title goes"),
  defaultTitle: z.string().max(120),
  description: z.string().max(320),
  keywords: z.string().max(400),
  ogImageId: z.string().nullable(),
  shareStyle: z.enum(["generated", "image"]),
  twitter: z.string().max(40),
  indexable: z.boolean(),
  workTitle: z.string().max(120),
  workDescription: z.string().max(320),
});
export type SeoConfig = z.infer<typeof SeoSchema>;

export const FeaturesSchema = z.object({
  commandMenu: z.boolean(),
  analytics: z.boolean(),
  contactForm: z.boolean(),
  respectDoNotTrack: z.boolean(),
  /** Comma-separated words that mark a contact message as spam. */
  spamWords: z.string().max(2000),
});

export const SiteSchema = z.object({
  version: z.literal(1),
  profile: ProfileSchema,
  services: z.array(ServiceSchema).max(12),
  experience: z.array(ExperienceSchema).max(30),
  sections: z.array(SectionSchema).max(24),
  nav: NavSchema,
  footer: FooterSchema,
  contact: ContactSchema,
  caseStudy: CaseStudySchema,
  workPage: WorkPageSchema,
  seo: SeoSchema,
  features: FeaturesSchema,
  theme: ThemeSchema,
});
export type SiteData = z.infer<typeof SiteSchema>;
export type SiteKey = keyof SiteData;

export const SITE_PART_SCHEMAS = {
  profile: ProfileSchema,
  services: z.array(ServiceSchema).max(12),
  experience: z.array(ExperienceSchema).max(30),
  sections: z.array(SectionSchema).max(24),
  nav: NavSchema,
  footer: FooterSchema,
  contact: ContactSchema,
  caseStudy: CaseStudySchema,
  workPage: WorkPageSchema,
  seo: SeoSchema,
  features: FeaturesSchema,
  theme: ThemeSchema,
} as const;
export type EditableSiteKey = keyof typeof SITE_PART_SCHEMAS;
