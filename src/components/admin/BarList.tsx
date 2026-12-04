export function BarList({ items, format, empty = "No data yet." }: { items: { label: string; value: number }[]; format?: (label: string) => string; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="muted small">{empty}</p>;
  return (
    <div className="barlist">
      {items.map((it, i) => (
        <div key={it.label} className="barlist-row">
          <span className="barlist-bar" style={{ width: `${(it.value / max) * 100}%`, animationDelay: `${i * 50}ms` }} />
          <span title={it.label}>{format ? format(it.label) : it.label}</span>
          <span>{it.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}
