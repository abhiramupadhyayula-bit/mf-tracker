// Pure return math, shared by fund NAVs and index prices.
export type Point = { date: Date; value: number }; // sorted newest -> oldest

export type Returns = { ret_1w: number | null; ret_1m: number | null; ret_ytd: number | null; latest: Point | null };

/** Latest point on or before the target date. */
function onOrBefore(series: Point[], target: Date): Point | null {
  for (const p of series) if (p.date.getTime() <= target.getTime()) return p;
  return null;
}

const pct = (now: number, then?: number | null) =>
  then && then > 0 ? +(((now / then) - 1) * 100).toFixed(2) : null;

export function computeReturns(series: Point[]): Returns {
  if (!series.length) return { ret_1w: null, ret_1m: null, ret_ytd: null, latest: null };
  const latest = series[0];
  const d = latest.date;
  const weekAgo = new Date(d); weekAgo.setDate(d.getDate() - 7);
  const monthAgo = new Date(d); monthAgo.setMonth(d.getMonth() - 1);
  const yearStart = new Date(d.getFullYear() - 1, 11, 31, 23, 59); // last value of previous year
  return {
    latest,
    ret_1w: pct(latest.value, onOrBefore(series, weekAgo)?.value),
    ret_1m: pct(latest.value, onOrBefore(series, monthAgo)?.value),
    ret_ytd: pct(latest.value, onOrBefore(series, yearStart)?.value),
  };
}

export function avg(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => typeof x === "number" && isFinite(x));
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
}
