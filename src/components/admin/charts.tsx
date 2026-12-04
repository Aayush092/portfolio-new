"use client";

import { useId, useMemo, useRef, useState } from "react";

type Point = { date: string; views: number; visitors: number };

function niceMax(n: number) {
  if (n <= 5) return 5;
  const p = Math.pow(10, Math.floor(Math.log10(n)));
  const m = n / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

function path(points: [number, number][]) {
  if (!points.length) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Locale-independent so server and browser render the same label. */
const fmtDay = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

/** Views and visitors over time, with a hover readout. */
export function TrafficChart({ data, height = 240 }: { data: Point[]; height?: number }) {
  const uid = useId().replace(/:/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 800;
  const H = height;
  const pad = { l: 36, r: 8, t: 12, b: 26 };
  const max = niceMax(Math.max(1, ...data.map((d) => d.views)));
  const x = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const views = useMemo(() => data.map((d, i) => [x(i), y(d.views)] as [number, number]), [data, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const visitors = useMemo(() => data.map((d, i) => [x(i), y(d.visitors)] as [number, number]), [data, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = `${path(views)} L${x(data.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));
  const labelEvery = Math.ceil(data.length / 6);

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const hp = hover !== null ? data[hover] : null;
  return (
    <div className="chart" ref={ref} style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Page views and visitors over the last ${data.length} days`}>
        <defs>
          <linearGradient id={`g-${uid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--a-accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--a-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--a-line)" strokeDasharray={t === 0 ? undefined : "3 4"} vectorEffect="non-scaling-stroke" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--a-faint)">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--a-faint)">
              {fmtDay(d.date)}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#g-${uid})`} className="chart-area" />
        <path d={path(visitors)} fill="none" stroke="var(--a-text)" strokeOpacity="0.35" strokeWidth="1.6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={path(views)} fill="none" stroke="var(--a-accent)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--a-line-2)" vectorEffect="non-scaling-stroke" />
            <circle cx={x(hover)} cy={y(data[hover].views)} r="4" fill="var(--a-panel)" stroke="var(--a-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </g>
        )}
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: `${(x(hover!) / W) * 100}%`, top: `${(y(hp.views) / H) * 100}%` }}>
          <strong>{fmtDay(hp.date)}</strong>
          {hp.views} views, {hp.visitors} visitors
        </div>
      )}
      <style>{`.chart svg{animation:chart-reveal 1.1s cubic-bezier(.2,.9,.1,1) both}.chart-area{opacity:0;animation:chart-fade .8s .4s forwards}@keyframes chart-reveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}@keyframes chart-fade{to{opacity:1}}@media (prefers-reduced-motion:reduce){.chart svg,.chart-area{animation:none;opacity:1}}`}</style>
    </div>
  );
}

export function Sparkline({ values, height = 36, color = "var(--a-accent)" }: { values: number[]; height?: number; color?: string }) {
  const W = 120;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, height - 3 - (v / max) * (height - 6)] as [number, number]);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <path d={path(pts)} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
