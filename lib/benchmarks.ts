// Benchmark indices. Primary source: Yahoo Finance index prices.
// Fallback: NAV of a low-cost index fund tracking the same index (public MF data).
import { computeReturns, Point, Returns } from "./returns";
import { getScheme } from "./mfapi";

export type Benchmark = {
  id: string;
  label: string;
  yahoo?: string;          // Yahoo Finance symbol
  proxyCode?: string;      // mfapi scheme code of an index fund tracking it
  peerKeyword?: string;    // for index funds/FoFs: peers must contain this in their name
  useCategoryAvg?: boolean; // no free index data (e.g. CRISIL debt indices)
};

export const BENCHMARKS: Benchmark[] = [
  { id: "NIFTY50", label: "Nifty 50", yahoo: "^NSEI", proxyCode: "120716", peerKeyword: "nifty 50 index" },
  { id: "NIFTY100", label: "Nifty 100", yahoo: "^CNX100", proxyCode: "120716" },
  { id: "NIFTY500", label: "Nifty 500", yahoo: "^CRSLDX", proxyCode: "120716" },
  { id: "NIFTYMID150", label: "Nifty Midcap 150", yahoo: "NIFTYMIDCAP150.NS", proxyCode: "147622", peerKeyword: "midcap 150 index" },
  { id: "NIFTYSMALL250", label: "Nifty Smallcap 250", yahoo: "NIFTYSMLCAP250.NS", proxyCode: "147623", peerKeyword: "smallcap 250 index" },
  { id: "NIFTYSMALL100", label: "Nifty Smallcap 100", yahoo: "^CNXSC", proxyCode: "147623" },
  { id: "NASDAQ100", label: "NASDAQ 100", yahoo: "^NDX", proxyCode: "149219", peerKeyword: "nasdaq 100" },
  { id: "SP500", label: "S&P 500", yahoo: "^GSPC", peerKeyword: "s&p 500" },
  { id: "SHORT_DEBT", label: "CRISIL Short Duration Debt Index (category-average proxy)", useCategoryAvg: true },
];

export const benchmarkById = (id?: string | null) => BENCHMARKS.find((b) => b.id === id);

/** Pick a sensible default benchmark from AMFI category + scheme name. */
export function defaultBenchmark(category: string, name: string): string {
  const c = (category || "").toLowerCase();
  const n = (name || "").toLowerCase();
  if (n.includes("nasdaq")) return "NASDAQ100";
  if (n.includes("s&p 500") || n.includes("us equity")) return "SP500";
  if (c.includes("mid cap") || n.includes("midcap 150")) return "NIFTYMID150";
  if (c.includes("small cap") || n.includes("smallcap")) return "NIFTYSMALL250";
  if (c.includes("large cap") || n.includes("nifty 50")) return "NIFTY50";
  if (c.includes("debt") || c.includes("duration") || c.includes("liquid") || c.includes("money market")) return "SHORT_DEBT";
  if (c.includes("fof") && c.includes("overseas")) return "SP500";
  return "NIFTY500";
}

async function yahooSeries(symbol: string): Promise<Point[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1d`;
  const res = await fetch(url, { cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 (mf-tracker)" } });
  if (!res.ok) throw new Error(`Yahoo ${symbol}: HTTP ${res.status}`);
  const j = await res.json();
  const r = j?.chart?.result?.[0];
  const ts: number[] = r?.timestamp ?? [];
  const close: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? [];
  const pts: Point[] = [];
  ts.forEach((t, i) => { const v = close[i]; if (typeof v === "number" && v > 0) pts.push({ date: new Date(t * 1000), value: v }); });
  if (pts.length < 10) throw new Error(`Yahoo ${symbol}: too little data`);
  return pts.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export type IndexReturns = Returns & { label: string; source: string };

const memo = new Map<string, Promise<IndexReturns | null>>();

/** Returns for a benchmark; null if it has no index data (use category average instead). */
export function benchmarkReturns(b: Benchmark): Promise<IndexReturns | null> {
  if (!memo.has(b.id)) {
    memo.set(b.id, (async () => {
      if (b.useCategoryAvg) return null;
      if (b.yahoo) {
        try { return { ...computeReturns(await yahooSeries(b.yahoo)), label: b.label, source: `Yahoo Finance ${b.yahoo}` }; }
        catch (e) { console.warn(String(e)); }
      }
      if (b.proxyCode) {
        try {
          const s = await getScheme(b.proxyCode);
          return { ...computeReturns(s.series), label: b.label, source: `Index-fund NAV proxy: ${s.meta.scheme_name}` };
        } catch (e) { console.warn(String(e)); }
      }
      return null;
    })());
  }
  return memo.get(b.id)!;
}
