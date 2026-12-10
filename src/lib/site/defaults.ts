import { getPreset } from "@/lib/theme/presets";
import type { Section, SiteData } from "./schema";
import { createSection } from "./sections";

function section(type: Section["type"], id: string, variant: string, overrides: Partial<Section> = {}, options: Section["options"] = {}): Section {
  const s = createSection(type, variant);
  return { ...s, id, ...overrides, options: { ...s.options, ...options } };
}

const poster = getPreset("poster");

export const DEFAULT_SITE: SiteData = {
  version: 1,
  profile: {
    name: "Ellis Marr",
    role: "Software engineer",
    headline: "I build web software for teams that run trucks, crews and timetables.",
    intro: "Eleven years in, mostly TypeScript and Postgres, independent since 2023. I like the moment a tool disappears into someone's day because it simply works.",
    location: "Melbourne, working remotely",
    timezone: "Australia/Melbourne",
    email: "hello@ellismarr.dev",
    availability: {
      status: "open",
      label: "Available from February 2027",
      note: "Smaller fixes can often start sooner.",
    },
    bio: "I started out building booking systems for a travel company in 2014 and never really left the world of schedules, routes and money moving between people.\n\nMost of my work now is for teams whose software runs something physical: trucks, inspectors, climbing walls. I care about the boring parts that make a tool trustworthy, like how it behaves offline, what happens when two people edit the same thing, and how fast the first screen appears.\n\nOutside client work I maintain Quill, a small open-source tool for readable test reports, and write the occasional note about Postgres.",
    portraitId: null,
    cvId: null,
    socials: [
      { id: "github", label: "GitHub", url: "https://github.com/" },
      { id: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/" },
      { id: "readcv", label: "Read.cv", url: "https://read.cv/" },
    ],
  },
  services: [
    { id: "product", title: "Product engineering", description: "Take a feature from a rough brief to production: data model, API, interface and the tests that keep it working.", terms: "Fixed scope, 4 to 10 weeks", status: "open", note: "" },
    { id: "performance", title: "Performance & reliability", description: "Find what makes an existing app slow or fragile and fix it in place, without a rewrite.", terms: "A one-week audit, then a weekly retainer", status: "open", note: "" },
    { id: "lead", title: "Contract tech lead", description: "Join your team to set technical direction, review code and help your engineers grow into the work.", terms: "3 to 6 months, 3 or 4 days a week", status: "waitlist", note: "Waitlist until April 2027" },
  ],
  experience: [
    { id: "independent", period: "2023 – now", role: "Independent engineer", org: "", summary: "Contract work for logistics, field-service and fintech teams.", current: true },
    { id: "pallet", period: "2019 – 2023", role: "Staff engineer", org: "Pallet", summary: "Warehouse management software; led the move to event-driven stock updates.", current: false },
    { id: "wayfare", period: "2016 – 2019", role: "Senior engineer", org: "Wayfare", summary: "Bookings and payments used by 300 independent travel agencies.", current: false },
    { id: "hatch", period: "2014 – 2016", role: "Developer", org: "Hatch & Co", summary: "Client websites and the studio's first internal tools.", current: false },
  ],
  sections: [
    section("hero", "hero", "poster", {}, { field: "accent" }),
    section("marquee", "marquee", "solid", {}, { field: "inverted" }),
    section("work", "work", "panels"),
    section("services", "services", "rows", {}, { band: "inverted" }),
    section("about", "about", "split"),
    section("experience", "experience", "table"),
    section("contact", "contact", "statement", {}, { field: "accent" }),
  ],
  nav: {
    items: [
      { id: "work", label: "Work", href: "#work" },
      { id: "services", label: "Services", href: "#services" },
      { id: "about", label: "About", href: "#about" },
      { id: "contact", label: "Contact", href: "#contact" },
    ],
    showCommandMenu: true,
    showThemeToggle: true,
    sticky: false,
    cta: { show: false, label: "Hire me", href: "#contact" },
  },
  footer: {
    note: "Built with Next.js and PostgreSQL.",
    showSocials: true,
    showBackToTop: true,
    bigName: true,
    bigNameText: "",
  },
  contact: {
    formTitle: "Send a message",
    askTiming: true,
    timingOptions: ["This month", "In 1 to 3 months", "Later this year", "Not sure yet"],
    askBudget: false,
    budgetOptions: ["Under $10k", "$10k to $30k", "$30k to $80k", "$80k+"],
    successMessage: "Thanks. I'll reply within two working days.",
    privacyNote: "Your message goes straight to my inbox. Nothing is added to a mailing list.",
    bookingLabel: "Book a 20-minute call",
    bookingUrl: "",
  },
  caseStudy: { variant: "poster", showToc: true, showMeta: true, showNext: true },
  workPage: {
    title: "All work",
    intro: "Every project with a write-up, newest first.",
    variant: "grid",
    showFilters: true,
  },
  seo: {
    siteName: "Ellis Marr",
    titleTemplate: "%s | Ellis Marr",
    defaultTitle: "Ellis Marr, software engineer",
    description: "Ellis Marr builds web software for teams that run trucks, crews and timetables. Independent software engineer based in Melbourne.",
    keywords: "software engineer, TypeScript, PostgreSQL, Next.js, contract developer",
    ogImageId: null,
    shareStyle: "generated",
    twitter: "",
    indexable: true,
    workTitle: "All work",
    workDescription: "Case studies of dispatch systems, field apps, booking platforms and developer tools.",
  },
  features: {
    commandMenu: true,
    analytics: true,
    contactForm: true,
    respectDoNotTrack: true,
    spamWords: "",
  },
  theme: poster.theme,
};
