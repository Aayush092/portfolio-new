"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { logout } from "@/app/admin/actions/auth";
import { createPost } from "@/app/admin/actions/posts";
import { createProject } from "@/app/admin/actions/projects";
import { discardSiteDraft, publishSite, undoLastPublish } from "@/app/admin/actions/site";
import { PART_LABELS } from "@/app/admin/actions/_util";
import { Icon, type IconName } from "@/components/Icon";
import { ModKey } from "@/components/ModKey";
import { StorageCtx } from "./media";
import { useToast } from "./Toaster";
import { Button, ConfirmDialog, Menu, Portal } from "./ui";

type NavItem = { href: string; label: string; icon: IconName; badge?: number };

export type ShellProps = {
  user: { name: string; email: string; role: "OWNER" | "EDITOR" };
  changed: (keyof typeof PART_LABELS)[];
  unread: number;
  site: { name: string; accent: string; accentText: string; url: string };
  projects: { id: string; title: string }[];
  storage: "local" | "vercel-blob";
  children: ReactNode;
};

function useAdminTheme() {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => setMode(document.documentElement.dataset.adminTheme === "dark" ? "dark" : "light"), []);
  const toggle = () => {
    const next = mode === "dark" ? "light" : "dark";
    document.documentElement.dataset.adminTheme = next;
    try {
      localStorage.setItem("pf-admin-theme", next);
    } catch {}
    setMode(next);
  };
  return { mode, toggle };
}

export function Shell({ user, changed, unread, site, projects, storage, children }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [sideOpen, setSideOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [publishing, startPublish] = useTransition();
  const [justPublished, setJustPublished] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discarding, startDiscard] = useTransition();
  const theme = useAdminTheme();

  const groups: { label: string; items: NavItem[] }[] = [
    { label: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: "grid" }, { href: "/admin/analytics", label: "Analytics", icon: "chart" }] },
    {
      label: "Content",
      items: [
        { href: "/admin/projects", label: "Projects", icon: "folder" },
        { href: "/admin/notes", label: "Writing", icon: "pencil" },
        { href: "/admin/profile", label: "Profile", icon: "user" },
        { href: "/admin/services", label: "Services", icon: "briefcase" },
        { href: "/admin/experience", label: "Experience", icon: "history" },
        { href: "/admin/media", label: "Media", icon: "image" },
      ],
    },
    { label: "Design", items: [{ href: "/admin/theme", label: "Theme", icon: "palette" }, { href: "/admin/layout", label: "Layout", icon: "layout" }] },
    { label: "Audience", items: [{ href: "/admin/inbox", label: "Inbox", icon: "inbox", badge: unread }, { href: "/admin/seo", label: "SEO", icon: "globe" }] },
    {
      label: "System",
      items: [
        { href: "/admin/history", label: "History", icon: "layers" },
        { href: "/admin/settings", label: "Settings", icon: "settings" },
      ],
    },
  ];
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/"));

  useEffect(() => setSideOpen(false), [pathname]);
  // Plain admin links navigate inside the app instead of reloading the page.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/admin") || url.pathname.startsWith("/admin/login")) return;
      e.preventDefault();
      router.push(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const publish = () =>
    startPublish(async () => {
      const r = await publishSite();
      if (!r.ok) return toast.error("Couldn't publish", r.error);
      toast.ok("Published", "Your changes are live on the site.", {
        label: "Undo",
        run: async () => {
          const u = await undoLastPublish();
          if (!u.ok) return toast.error("Couldn't undo", u.error);
          toast.ok("Publish undone", "The site is back to how it was.");
          router.refresh();
        },
      });
      setJustPublished(true);
      setTimeout(() => setJustPublished(false), 2200);
      router.refresh();
    });

  const initials = site.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="adm-shell">
      <aside className={`adm-side ${sideOpen ? "is-open" : ""}`} aria-label="Admin navigation">
        <a className="adm-site" href={site.url} target="_blank" rel="noopener noreferrer" title="Open the live site">
          <span className="adm-site-mark" style={{ background: site.accent, color: site.accentText }}>
            {initials}
          </span>
          <span style={{ minWidth: 0 }}>
            <span className="adm-site-name">{site.name}</span>
            <span className="adm-site-url">
              {site.url.replace(/^https?:\/\//, "")} <Icon name="arrowUpRight" size={12} />
            </span>
          </span>
        </a>
        <nav className="adm-nav">
          {groups.map((g) => (
            <div className="adm-nav-group" key={g.label}>
              <p>{g.label}</p>
              {g.items.map((it) => (
                <a key={it.href} href={it.href} className={isActive(it.href) ? "is-active" : ""} aria-current={isActive(it.href) ? "page" : undefined} onClick={(e) => {
                  if (e.metaKey || e.ctrlKey) return;
                  e.preventDefault();
                  router.push(it.href);
                }}>
                  {isActive(it.href) && <motion.span layoutId="adm-nav-hl" className="adm-nav-hl" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
                  <Icon name={it.icon} size={17} />
                  {it.label}
                  {!!it.badge && <span className="count">{it.badge}</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="adm-side-foot">
          <Menu
            align="start"
            side="top"
            width={226}
            trigger={(p) => (
              <button className="adm-user" type="button" {...p} aria-label="Account menu">
                <span className="adm-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="adm-user-name">{user.name}</span>
                  <span className="adm-user-role">{user.role === "OWNER" ? "Owner" : "Editor"}</span>
                </span>
                <Icon name="chevronUp" size={15} />
              </button>
            )}
          >
            {(close) => (
              <div>
                <p className="menu-label">{user.email}</p>
                <a href="/admin/settings" onClick={close}>
                  <Icon name="settings" size={16} /> Account and security
                </a>
                <button type="button" onClick={() => { theme.toggle(); close(); }}>
                  <Icon name={theme.mode === "dark" ? "sun" : "moon"} size={16} /> {theme.mode === "dark" ? "Light mode" : "Dark mode"}
                </button>
                <div className="menu-sep" />
                <form action={logout}>
                  <button type="submit">
                    <Icon name="logout" size={16} /> Sign out
                  </button>
                </form>
              </div>
            )}
          </Menu>
        </div>
      </aside>
      {sideOpen && <div className="dlg-back" style={{ zIndex: 140, background: "rgba(0,0,0,.3)" }} onClick={() => setSideOpen(false)} />}

      <div className="adm-main">
        <header className="adm-top">
          <Button className="adm-menu-btn" variant="ghost" iconOnly icon="menu" onClick={() => setSideOpen(true)}>
            Open menu
          </Button>
          <button type="button" className="adm-search" onClick={() => setCmdOpen(true)}>
            <Icon name="search" size={16} />
            <span>Search or jump to…</span>
            <ModKey k="K" />
          </button>
          <div className="adm-top-right">
            {changed.length > 0 ? (
              <Menu
                width={280}
                trigger={(p) => (
                  <button type="button" className="draft-pill" {...p}>
                    <i aria-hidden="true" />
                    {changed.length} unpublished {changed.length === 1 ? "change" : "changes"}
                  </button>
                )}
              >
                {(close) => (
                  <>
                    <p className="menu-label">Changed since you last published</p>
                    {changed.map((k) => (
                      <p key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", fontSize: 13.5 }}>
                        <Icon name="pencil" size={14} /> {PART_LABELS[k]}
                      </p>
                    ))}
                    <div className="menu-sep" />
                    <a href="/api/preview?path=/" target="_blank" rel="noopener noreferrer" onClick={close}>
                      <Icon name="eye" size={16} /> Preview changes
                    </a>
                    <button type="button" className="danger" onClick={() => { close(); setDiscardOpen(true); }}>
                      <Icon name="undo" size={16} /> Discard changes
                    </button>
                  </>
                )}
              </Menu>
            ) : (
              <span className="draft-pill draft-pill--clean" title="The live site matches your settings">
                <i aria-hidden="true" /> Live
              </span>
            )}
            <a className="b b--ghost" href="/api/preview?path=/" target="_blank" rel="noopener noreferrer" title="Open the site with unpublished changes">
              <Icon name="eye" size={16} /> <span className="hide-sm">Preview</span>
            </a>
            <Button variant="primary" icon={justPublished ? "check" : "send"} onClick={publish} loading={publishing} disabled={!changed.length && !justPublished}>
              {justPublished ? "Published" : "Publish"}
            </Button>
          </div>
        </header>
        <StorageCtx.Provider value={storage}>
          <div key={pathname} className={/^\/admin\/(theme|layout)(\/|$)/.test(pathname) ? "adm-content adm-content--wide adm-enter" : "adm-content adm-enter"}>
            {children}
          </div>
        </StorageCtx.Provider>
      </div>

      <AdminCommand open={cmdOpen} onClose={() => setCmdOpen(false)} groups={groups} projects={projects} onPublish={publish} onToggleTheme={theme.toggle} />
      <ConfirmDialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="Discard unpublished changes?"
        description="Settings go back to what's live on the site now. Projects and media aren't affected."
        confirmLabel="Discard changes"
        danger
        loading={discarding}
        onConfirm={() =>
          startDiscard(async () => {
            const r = await discardSiteDraft();
            if (!r.ok) return toast.error("Couldn't discard", r.error);
            toast.ok("Changes discarded");
            setDiscardOpen(false);
            router.refresh();
          })
        }
      />
    </div>
  );
}

type Cmd = { id: string; label: string; group: string; icon: IconName; sub?: string; run: () => void };

function AdminCommand({ open, onClose, groups, projects, onPublish, onToggleTheme }: { open: boolean; onClose: () => void; groups: { label: string; items: NavItem[] }[]; projects: { id: string; title: string }[]; onPublish: () => void; onToggleTheme: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const all: Cmd[] = useMemo(() => {
    const go = (href: string) => () => router.push(href);
    return [
      ...groups.flatMap((g) => g.items.map((i) => ({ id: i.href, label: i.label, group: "Go to", icon: i.icon, run: go(i.href) }))),
      { id: "new", label: "New project", group: "Actions", icon: "plus", run: () => createProject() },
      { id: "new-note", label: "New note", group: "Actions", icon: "pencil", run: () => createPost() },
      { id: "publish", label: "Publish changes", group: "Actions", icon: "send", run: onPublish },
      { id: "preview", label: "Preview site", group: "Actions", icon: "eye", run: () => window.open("/api/preview?path=/", "_blank") },
      { id: "theme", label: "Switch admin light/dark", group: "Actions", icon: "moon", run: onToggleTheme },
      { id: "upload", label: "Upload files", group: "Actions", icon: "upload", run: go("/admin/media") },
      ...projects.map((p) => ({ id: `p-${p.id}`, label: p.title, group: "Projects", icon: "folder" as IconName, sub: "Edit", run: go(`/admin/projects/${p.id}`) })),
    ];
  }, [groups, projects, router, onPublish, onToggleTheme]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? all.filter((c) => `${c.label} ${c.group}`.toLowerCase().includes(s)) : all;
  }, [all, q]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => input.current?.focus(), 20);
    }
  }, [open]);
  useEffect(() => setActive(0), [q]);
  useEffect(() => list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }), [active]);

  const exec = (c?: Cmd) => {
    if (!c) return;
    onClose();
    c.run();
  };

  let lastGroup = "";
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <motion.div className="dlg-back" style={{ placeItems: "start center", paddingTop: "12vh" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <motion.div
              className="acmd"
              role="dialog"
              aria-modal="true"
              aria-label="Command menu"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 480, damping: 36 }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(results.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  exec(results[active]);
                } else if (e.key === "Escape") onClose();
              }}
            >
              <div className="acmd-in">
                <Icon name="search" size={18} />
                <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages, projects and actions" aria-label="Search" />
                <kbd>esc</kbd>
              </div>
              <div className="acmd-list" ref={list}>
                {results.map((c, i) => {
                  const head = c.group !== lastGroup ? (lastGroup = c.group) : null;
                  return (
                    <div key={c.id}>
                      {head && <p className="acmd-group">{head}</p>}
                      <button type="button" data-i={i} className="acmd-item" onMouseMove={() => setActive(i)} onClick={() => exec(c)}>
                        {i === active && <motion.span layoutId="acmd-hl" className="acmd-hl" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
                        <Icon name={c.icon} size={16} />
                        {c.label}
                        {c.sub && <span className="sub">{c.sub}</span>}
                      </button>
                    </div>
                  );
                })}
                {!results.length && <p className="muted" style={{ padding: 20 }}>Nothing matches “{q}”.</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
