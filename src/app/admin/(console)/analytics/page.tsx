import type { Metadata } from "next";
import { BarList } from "@/components/admin/BarList";
import { TrafficChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/admin/ui";
import { delta, deviceSplit, engagementTotals, intentClicks, periodTotals, readingEngagement, topCampaigns, topCountries, topPaths, topReferrers, topSources, trafficSeries } from "@/lib/admin/analytics";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireUser();
  const { range } = await searchParams;
  const days = RANGES.includes(Number(range) as (typeof RANGES)[number]) ? Number(range) : 30;
  const [series, totals, pages, refs, countries, devices, sources, campaigns, reading, engaged, clicks] = await Promise.all([
    trafficSeries(days),
    periodTotals(days),
    topPaths(days, 10),
    topReferrers(days, 8),
    topCountries(days, 8),
    deviceSplit(days),
    topSources(days, 8),
    topCampaigns(days, 6),
    readingEngagement(days),
    engagementTotals(days),
    intentClicks(days),
  ]);
  const fmtTime = (s: number | null) => (s === null ? "–" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);
  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  const country = (c: string) => {
    try {
      return regions.of(c) ?? c;
    } catch {
      return c;
    }
  };
  const perVisitor = totals.visitors ? (totals.views / totals.visitors).toFixed(1) : "0";
  const kpis = [
    { label: "Visitors", value: totals.visitors.toLocaleString("en-US"), d: delta(totals.visitors, totals.prevVisitors) },
    { label: "Page views", value: totals.views.toLocaleString("en-US"), d: delta(totals.views, totals.prevViews) },
    { label: "Pages per visit", value: perVisitor, d: 0 },
    { label: "Engaged visits", value: engaged.measured ? `${Math.round((engaged.engaged / engaged.measured) * 100)}%` : "–", d: 0, hint: "Read for 30s or scrolled three quarters" },
    { label: "Top source", value: sources[0]?.label ?? refs[0]?.label ?? "Direct", d: 0 },
  ];

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Privacy-friendly counts: no cookies, no third parties, and visitor ids that reset every day."
        actions={
          <div className="seg" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <a key={r} href={`/admin/analytics?range=${r}`} className="b b--sm" style={{ boxShadow: "none", background: r === days ? "var(--a-panel)" : "transparent", color: r === days ? "var(--a-text)" : "var(--a-muted)" }} aria-current={r === days ? "page" : undefined}>
                {r} days
              </a>
            ))}
          </div>
        }
      />
      <div className="grid">
        <section className="panel span-12">
          <div className="kpis">
            {kpis.map((k) => (
              <div className="kpi" key={k.label}>
                <p className="kpi-label">{k.label}</p>
                <p className="kpi-value" style={{ fontSize: k.label === "Top source" ? 20 : undefined }}>
                  {k.value}
                  {k.d !== 0 && <span className={`kpi-delta ${k.d > 0 ? "up" : "down"}`}>{k.d > 0 ? "+" : ""}{k.d}%</span>}
                </p>
                {k.d !== 0 && <p className="muted small">vs the {days} days before</p>}
                {"hint" in k && k.hint && <p className="muted small">{k.hint}</p>}
              </div>
            ))}
          </div>
        </section>
        <section className="panel span-12">
          <div className="panel-head">
            <h2>Traffic, last {days} days</h2>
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
            <TrafficChart data={series} height={280} />
          </div>
        </section>
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Pages</h2>
          </div>
          <div className="panel-body">
            <BarList items={pages} format={(p) => (p === "/" ? "Home" : p)} />
          </div>
        </section>
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Where visitors came from</h2>
          </div>
          <div className="panel-body">
            <BarList items={refs} empty="Visits from links on other sites will show here." />
          </div>
        </section>
        <section className="panel span-12">
          <div className="panel-head">
            <h2>How case studies and notes are read</h2>
            <p className="muted small">Depth is how far down the page people got; time is the typical (median) time with the tab open.</p>
          </div>
          <div className="panel-body" style={{ overflowX: "auto" }}>
            {reading.length === 0 ? (
              <p className="muted small">Reading data appears as people open case studies and notes.</p>
            ) : (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th className="num">Views</th>
                    <th className="num">Avg. depth</th>
                    <th className="num">Read to the end</th>
                    <th className="num">Typical time</th>
                  </tr>
                </thead>
                <tbody>
                  {reading.map((r) => (
                    <tr key={r.path}>
                      <td>
                        <a href={r.path} target="_blank" rel="noopener noreferrer">
                          {r.path}
                        </a>
                      </td>
                      <td className="num">{r.views}</td>
                      <td className="num">
                        {r.depth === null ? (
                          "–"
                        ) : (
                          <span className="depth">
                            <i style={{ "--w": `${r.depth}%` } as React.CSSProperties} />
                            {r.depth}%
                          </span>
                        )}
                      </td>
                      <td className="num">{r.finished === null ? "–" : `${r.finished}%`}</td>
                      <td className="num">{fmtTime(r.seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Sources</h2>
          </div>
          <div className="panel-body">
            <BarList items={sources} empty="Search, LinkedIn, GitHub, Direct and others show here as visits arrive." />
          </div>
        </section>
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Clicks that show interest</h2>
          </div>
          <div className="panel-body">
            <BarList items={clicks} empty="Clicks on your email address, links to GitHub or other sites, and downloads show here." />
          </div>
        </section>
        {campaigns.length > 0 && (
          <section className="panel span-6">
            <div className="panel-head">
              <h2>Campaigns</h2>
              <p className="muted small">From links tagged with utm_campaign.</p>
            </div>
            <div className="panel-body">
              <BarList items={campaigns} />
            </div>
          </section>
        )}
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Countries</h2>
          </div>
          <div className="panel-body">
            <BarList items={countries} format={country} empty="Countries are detected when the site runs on Vercel." />
          </div>
        </section>
        <section className="panel span-6">
          <div className="panel-head">
            <h2>Devices</h2>
          </div>
          <div className="panel-body">
            <BarList items={devices} format={(d) => d.charAt(0).toUpperCase() + d.slice(1)} />
          </div>
        </section>
      </div>
    </>
  );
}
