import type { Metadata } from "next";
import { PART_LABELS } from "@/app/admin/actions/_util";
import { BarList } from "@/components/admin/BarList";
import { Sparkline, TrafficChart } from "@/components/admin/charts";
import { AvailabilitySwitch, SitePreview } from "@/components/admin/DashboardBits";
import { LinkButton, PageHeader } from "@/components/admin/ui";
import { Icon } from "@/components/Icon";
import { delta, periodTotals, topPaths, trafficSeries } from "@/lib/admin/analytics";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getDraftSite, getDraftStatus } from "@/lib/site/store";

export const metadata: Metadata = { title: "Dashboard" };

function Delta({ value }: { value: number }) {
  if (!value) return null;
  return (
    <span className={`kpi-delta ${value > 0 ? "up" : "down"}`}>
      <Icon name={value > 0 ? "arrowUp" : "chevronDown"} size={12} strokeWidth={2.4} />
      {Math.abs(value)}%
    </span>
  );
}

function ago(d: Date) {
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export default async function Dashboard() {
  const user = await requireUser();
  const [site, status, series, totals, pages, unread, messages, activity, projectCounts] = await Promise.all([
    getDraftSite(),
    getDraftStatus(),
    trafficSeries(30),
    periodTotals(30),
    topPaths(30, 6),
    db.message.count({ where: { status: "NEW" } }),
    db.message.findMany({ where: { status: { in: ["NEW", "READ"] } }, orderBy: { createdAt: "desc" }, take: 4 }),
    db.activity.findMany({ orderBy: { createdAt: "desc" }, take: 7, include: { user: { select: { name: true } } } }),
    db.project.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const published = projectCounts.find((p) => p.status === "PUBLISHED")?._count._all ?? 0;
  const drafts = projectCounts.find((p) => p.status === "DRAFT")?._count._all ?? 0;
  const t = site.theme;
  const first = user.name.split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Hello, ${first}`}
        description="Traffic, messages and recent changes for your portfolio."
        actions={
          <>
            <LinkButton href="/admin/projects" icon="folder">
              Projects
            </LinkButton>
            <LinkButton href={process.env.SITE_URL || "/"} icon="arrowUpRight" external>
              Open site
            </LinkButton>
          </>
        }
      />

      {status.changed.length > 0 && (
        <div className="banner" role="status">
          <Icon name="alert" size={18} />
          <p>
            <strong>Unpublished changes:</strong> {status.changed.map((k) => PART_LABELS[k]).join(", ")}. Visitors still see the last published version.
          </p>
          <LinkButton href="/api/preview?path=/" icon="eye" size="sm" external>
            Preview
          </LinkButton>
        </div>
      )}

      <div className="grid">
        <section className="panel span-12 site-card">
          <SitePreview />
          <div className="site-card-body">
            <div>
              <p className="muted small">Your site</p>
              <h2>{site.profile.name}</h2>
              <p className="muted">{site.profile.role}</p>
            </div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <span className="theme-chip">
                <span className="dots">
                  <i style={{ background: t.light.bg }} />
                  <i style={{ background: t.light.text }} />
                  <i style={{ background: t.light.accent }} />
                </span>
                {t.name} theme
              </span>
              <span className="badge">{site.sections.filter((s) => s.visible).length} sections</span>
            </div>
            <div>
              <p className="f-label" style={{ marginBottom: 6 }}>
                Availability
              </p>
              <AvailabilitySwitch profile={site.profile} />
            </div>
            <div className="row" style={{ flexWrap: "wrap", marginTop: "auto" }}>
              <LinkButton href="/admin/theme" icon="palette" size="sm">
                Customize theme
              </LinkButton>
              <LinkButton href="/admin/layout" icon="layout" size="sm">
                Edit layout
              </LinkButton>
              <LinkButton href="/admin/profile" icon="user" size="sm">
                Edit profile
              </LinkButton>
            </div>
          </div>
        </section>

        <section className="panel span-12">
          <div className="kpis">
            <div className="kpi">
              <p className="kpi-label">Visitors, 30 days</p>
              <p className="kpi-value">
                {totals.visitors.toLocaleString()}
                <Delta value={delta(totals.visitors, totals.prevVisitors)} />
              </p>
              <Sparkline values={series.map((s) => s.visitors)} />
            </div>
            <div className="kpi">
              <p className="kpi-label">Page views, 30 days</p>
              <p className="kpi-value">
                {totals.views.toLocaleString()}
                <Delta value={delta(totals.views, totals.prevViews)} />
              </p>
              <Sparkline values={series.map((s) => s.views)} color="var(--a-text)" />
            </div>
            <div className="kpi">
              <p className="kpi-label">Unread messages</p>
              <p className="kpi-value">{unread}</p>
              <a className="small" href="/admin/inbox" style={{ color: "var(--a-accent-text)", fontWeight: 600, textDecoration: "none" }}>
                Open inbox
              </a>
            </div>
            <div className="kpi">
              <p className="kpi-label">Projects</p>
              <p className="kpi-value">{published}</p>
              <p className="muted small">
                published{drafts ? `, ${drafts} in draft` : ""}
              </p>
            </div>
          </div>
        </section>

        <section className="panel span-8">
          <div className="panel-head">
            <h2>Traffic</h2>
            <div className="chart-legend">
              <span>
                <i style={{ background: "var(--a-accent)" }} /> Page views
              </span>
              <span>
                <i style={{ background: "var(--a-muted)" }} /> Visitors
              </span>
            </div>
          </div>
          <div className="panel-body">
            <TrafficChart data={series} />
          </div>
        </section>

        <section className="panel span-4">
          <div className="panel-head">
            <h2>Top pages</h2>
            <a className="small muted" href="/admin/analytics">
              All analytics
            </a>
          </div>
          <div className="panel-body">
            <BarList items={pages} format={(p) => (p === "/" ? "Home" : p)} />
          </div>
        </section>

        <section className="panel span-6">
          <div className="panel-head">
            <h2>Latest messages</h2>
            <a className="small muted" href="/admin/inbox">
              Inbox
            </a>
          </div>
          <div className="panel-body">
            {messages.length ? (
              messages.map((m) => (
                <a key={m.id} className="msg-row" href={`/admin/inbox?m=${m.id}`}>
                  <span className="adm-avatar" style={{ background: m.status === "NEW" ? "var(--a-accent)" : "var(--a-line-2)", color: m.status === "NEW" ? "#fff" : "var(--a-text)" }}>
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span className="row-between">
                      <strong>{m.name}</strong>
                      <span className="muted small">{ago(m.createdAt)}</span>
                    </span>
                    <p>{m.body}</p>
                  </span>
                </a>
              ))
            ) : (
              <p className="muted">Messages from your contact form will appear here.</p>
            )}
          </div>
        </section>

        <section className="panel span-6">
          <div className="panel-head">
            <h2>Recent activity</h2>
          </div>
          <div className="panel-body">
            <div className="feed">
              {activity.map((a) => (
                <div key={a.id} className="feed-row">
                  <span className="feed-dot" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p>
                      <strong>{a.user?.name ?? "System"}</strong> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
                      {a.target ? <span className="muted">: {a.target}</span> : null}
                    </p>
                    <p className="muted small">{ago(a.createdAt)}</p>
                  </div>
                </div>
              ))}
              {!activity.length && <p className="muted">Changes you make will be listed here.</p>}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
