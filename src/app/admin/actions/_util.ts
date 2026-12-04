import { ZodError } from "zod";

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

export const PART_LABELS = {
  profile: "Profile",
  services: "Services",
  experience: "Experience",
  sections: "Home layout",
  nav: "Navigation",
  footer: "Footer",
  contact: "Contact form",
  caseStudy: "Case study layout",
  workPage: "Work page",
  seo: "SEO",
  features: "Features",
  theme: "Theme",
} as const;

function describe(err: unknown) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const where = issue?.path?.length ? `${issue.path.join(" › ")}: ` : "";
    return `${where}${issue?.message ?? "Some values are not valid."}`;
  }
  const e = err as { code?: string; message?: string; digest?: string };
  if (e?.digest?.startsWith("NEXT_REDIRECT")) throw err;
  if (e?.code === "P2002") return "That value is already used. Try another.";
  if (e?.code === "P2025") return "That item no longer exists. Refresh the page.";
  return e?.message || "Something went wrong. Try again.";
}

export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}
