// India public MF data: mfapi.in (NAV history, sourced from AMFI)
import { Point } from "./returns";

export type SchemeMeta = {
  fund_house: string;
  scheme_type: string;
  scheme_category: string;
  scheme_code: number;
  scheme_name: string;
};

export type Scheme = { meta: SchemeMeta; series: Point[] };

const cache = new Map<string, Promise<Scheme>>();

function parseDMY(s: string): Date {
  const [dd, mm, yyyy] = s.split("-").map(Number);
  return new Date(yyyy, mm - 1, dd);
}

export function getScheme(code: string): Promise<Scheme> {
  const key = String(code).trim();
  if (!cache.has(key)) {
    const p = (async () => {
      const res = await fetch(`https://api.mfapi.in/mf/${encodeURIComponent(key)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`mfapi ${key}: HTTP ${res.status}`);
      const json = await res.json();
      if (!json?.meta?.scheme_name || !Array.isArray(json.data) || !json.data.length)
        throw new Error(`Scheme code ${key} not found`);
      const series: Point[] = json.data
        .map((r: { date: string; nav: string }) => ({ date: parseDMY(r.date), value: parseFloat(r.nav) }))
        .filter((p: Point) => isFinite(p.value) && p.value > 0)
        .sort((a: Point, b: Point) => b.date.getTime() - a.date.getTime());
      return { meta: json.meta as SchemeMeta, series };
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}
