import type { Metadata } from "next";
import { BarList } from "@/components/admin/BarList";
import { TrafficChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/admin/ui";
import { delta, deviceSplit, periodTotals, topCountries, topPaths, topReferrers, trafficSeries } from "@/lib/admin/analytics";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireUser();
  const { range } = await searchParams;
  const days = RANGES.includes(Number(range) as (typeof RANGES)[number]) ? Number(range) : 30;
  const [series, totals, pages, refs, countries, devices] = await Promise.all([trafficSeries(days), periodTotals(days), topPaths(days, 10), topReferrers(days, 8), topCountries(days, 8), deviceSplit(days)]);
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
    { label: "Top source", value: refs[0]?.label ?? "Direct", d: 0 },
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
