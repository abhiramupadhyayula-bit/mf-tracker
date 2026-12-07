// Category average: AMFI's daily NAVAll.txt lists every scheme grouped by SEBI category.
// We sample one Direct-Growth scheme per AMC in the fund's category and average their returns.
import { avg, computeReturns } from "./returns";
import { getScheme } from "./mfapi";

type Row = { code: string; name: string; category: string; amc: string };

let amfiPromise: Promise<Row[]> | null = null;

function loadAmfi(): Promise<Row[]> {
  if (!amfiPromise) {
    amfiPromise = (async () => {
      const res = await fetch("https://portal.amfiindia.com/spages/NAVAll.txt", { cache: "no-store" });
      if (!res.ok) throw new Error(`AMFI NAVAll HTTP ${res.status}`);
      const text = await res.text();
      const rows: Row[] = [];
      let category = "", amc = "";
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("Scheme Code")) continue;
        if (!line.includes(";")) {
          const m = line.match(/Schemes\s*\((.+)\)\s*$/i);
          if (m) category = m[1].trim(); else amc = line;
          continue;
        }
        const f = line.split(";");
        const name = f[3] ?? "";
        const plan = f.length >= 8 ? f[4] : "";
        const option = f.length >= 8 ? f[5] : "";
        const full = `${name} ${plan} ${option}`.toLowerCase();
        if (!full.includes("direct") || !full.includes("growth")) continue;
        if (/idcw|dividend|bonus|segregated/.test(full)) continue;
        rows.push({ code: f[0], name, category, amc });
      }
      return rows;
    })();
    amfiPromise.catch(() => { amfiPromise = null; });
  }
  return amfiPromise;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type CategoryAvg = { ret_1w: number | null; ret_1m: number | null; ret_ytd: number | null; peers: number; peerNames: string[] };

const memo = new Map<string, Promise<CategoryAvg>>();

export function categoryAverage(category: string, peerKeyword?: string, maxPeers = 8): Promise<CategoryAvg> {
  const key = `${category}|${peerKeyword ?? ""}`;
  if (!memo.has(key)) {
    memo.set(key, (async () => {
      const rows = await loadAmfi();
      const cat = norm(category);
      let peers = rows.filter((r) => { const c = norm(r.category); return c && (c === cat || c.includes(cat) || cat.includes(c)); });
      if (peerKeyword) peers = peers.filter((r) => norm(r.name).includes(norm(peerKeyword)));
      // one per AMC for a fair cross-section
      const seen = new Set<string>();
      const sample = peers.filter((r) => (seen.has(r.amc) ? false : (seen.add(r.amc), true))).slice(0, maxPeers);
      const results = await Promise.allSettled(sample.map((r) => getScheme(r.code)));
      const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const rets = ok.map((s) => computeReturns(s.series));
      return {
        ret_1w: avg(rets.map((r) => r.ret_1w)),
        ret_1m: avg(rets.map((r) => r.ret_1m)),
        ret_ytd: avg(rets.map((r) => r.ret_ytd)),
        peers: ok.length,
        peerNames: ok.map((s) => s.meta.scheme_name),
      };
    })().catch((e) => { console.warn("category avg failed", String(e)); return { ret_1w: null, ret_1m: null, ret_ytd: null, peers: 0, peerNames: [] }; }));
  }
  return memo.get(key)!;
}
