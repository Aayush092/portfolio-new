import type { CommandItem } from "@/components/site/CommandMenu";
import type { SiteContext } from "./context";
import { isExternal, resolveHref } from "./render";

export function buildCommandItems(ctx: SiteContext): CommandItem[] {
  const { site, projects, posts, cv } = ctx;
  const items: CommandItem[] = projects.map((p) => ({
    id: `p-${p.id}`,
    group: "Work",
    label: p.title,
    hint: p.summary,
    meta: p.year ? String(p.year) : undefined,
    href: `/work/${p.slug}`,
    icon: "swatch",
    color: p.color,
  }));

  for (const n of site.nav.items) {
    const href = resolveHref(n.href, false);
    items.push({ id: `n-${n.id}`, group: "Pages", label: n.label, href, icon: "hash", external: isExternal(href) });
  }
  items.push({ id: "all-work", group: "Pages", label: "All work", hint: `${projects.length} projects`, href: "/work", icon: "folder" });
  if (posts.length) {
    items.push({ id: "all-notes", group: "Pages", label: "Writing", hint: `${posts.length} ${posts.length === 1 ? "note" : "notes"}`, href: "/notes", icon: "pencil" });
    for (const p of posts.slice(0, 12)) items.push({ id: `w-${p.id}`, group: "Writing", label: p.title, hint: p.excerpt, meta: `${p.minutes} min`, href: `/notes/${p.slug}`, icon: "text" });
  }

  if (site.profile.email) items.push({ id: "copy-email", group: "Actions", label: "Copy email address", hint: site.profile.email, icon: "copy", action: "copy-email" });
  if (site.profile.email) items.push({ id: "write-email", group: "Actions", label: "Write an email", hint: site.profile.email, icon: "mail", href: `mailto:${site.profile.email}`, external: true });
  if (cv) items.push({ id: "cv", group: "Actions", label: "Download CV", hint: cv.filename, icon: "download", href: cv.url, download: true });
  if (site.theme.allowToggle) {
    items.push({ id: "theme-light", group: "Appearance", label: "Light mode", hint: "Use the light palette", icon: "sun", action: "theme-light" });
    items.push({ id: "theme-dark", group: "Appearance", label: "Dark mode", hint: "Use the dark palette", icon: "moon", action: "theme-dark" });
    items.push({ id: "theme-system", group: "Appearance", label: "Match my device", hint: "Follow the system setting", icon: "monitor", action: "theme-system" });
  }

  for (const s of site.profile.socials) {
    items.push({ id: `s-${s.id}`, group: "Elsewhere", label: s.label, hint: s.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), icon: "arrowUpRight", href: s.url, external: true });
  }
  return items;
}
