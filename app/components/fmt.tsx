export function Pct({ v }: { v: number | string | null | undefined }) {
  if (v === null || v === undefined || v === "") return <span className="mut">–</span>;
  const n = Number(v);
  return <span className={n >= 0 ? "pos" : "neg"}>{n >= 0 ? "+" : ""}{n.toFixed(2)}%</span>;
}

export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="mut">trend builds up week by week</span>;
  const w = 160, h = 34, min = Math.min(...values, 0), max = Math.max(...values, 0), r = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / r) * h}`).join(" ");
  const zero = h - ((0 - min) / r) * h;
  return (
    <svg width={w} height={h} aria-label="weekly return trend">
      <line x1="0" x2={w} y1={zero} y2={zero} stroke="#ddd" />
      <polyline points={pts} fill="none" stroke="#3b5bdb" strokeWidth="2" />
    </svg>
  );
}
