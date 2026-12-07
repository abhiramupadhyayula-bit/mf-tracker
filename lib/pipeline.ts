import { db, Fund } from "./supabase";
import { getScheme } from "./mfapi";
import { computeReturns } from "./returns";
import { BENCHMARKS, benchmarkById, benchmarkReturns, defaultBenchmark } from "./benchmarks";
import { categoryAverage } from "./category";
import { weeklyHeadlines } from "./news";
import { writeReport } from "./gemini";
import { emailReport } from "./email";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

async function activeFunds(): Promise<Fund[]> {
  const { data, error } = await db().from("funds").select("*").eq("active", true).order("created_at");
  if (error) throw error;
  return data as Fund[];
}

/** Daily job: store the latest NAV of every tracked fund. */
export async function runDaily() {
  const funds = await activeFunds();
  const out = await Promise.allSettled(funds.map(async (f) => {
    const s = await getScheme(f.scheme_code);
    const latest = s.series[0];
    const { error } = await db().from("daily_navs").upsert({ scheme_code: f.scheme_code, nav_date: iso(latest.date), nav: latest.value });
    if (error) throw error;
    return { code: f.scheme_code, nav: latest.value, date: iso(latest.date) };
  }));
  return out.map((o, i) => (o.status === "fulfilled" ? o.value : { code: funds[i].scheme_code, error: String(o.reason) }));
}

/** Computes all numbers for every fund (no AI). */
export async function computeFundStats(funds: Fund[]) {
  return Promise.all(funds.map(async (f) => {
    const s = await getScheme(f.scheme_code);
    const r = computeReturns(s.series);
    const category = s.meta.scheme_category || f.category || "";
    const b = benchmarkById(f.benchmark_id) ?? benchmarkById(defaultBenchmark(category, s.meta.scheme_name))!;
    const needsKeyword = /index|fof|fund of fund/i.test(category);
    const [bench, cat] = await Promise.all([
      benchmarkReturns(b),
      categoryAverage(category, needsKeyword ? b.peerKeyword : undefined, 6),
    ]);
    const benchVals = bench ?? { ret_1w: cat.ret_1w, ret_1m: cat.ret_1m, ret_ytd: cat.ret_ytd, source: "Category average (no free index data)" };
    return {
      scheme_code: f.scheme_code,
      scheme_name: s.meta.scheme_name,
      category,
      nav: r.latest?.value ?? null,
      nav_date: r.latest ? iso(r.latest.date) : null,
      ret_1w: r.ret_1w, ret_1m: r.ret_1m, ret_ytd: r.ret_ytd,
      bench_label: b.label,
      bench_source: benchVals.source,
      bench_1w: benchVals.ret_1w, bench_1m: benchVals.ret_1m, bench_ytd: benchVals.ret_ytd,
      cat_1w: cat.ret_1w, cat_1m: cat.ret_1m, cat_ytd: cat.ret_ytd, cat_peers: cat.peers,
      vs_bench_1w: diff(r.ret_1w, benchVals.ret_1w), vs_bench_1m: diff(r.ret_1m, benchVals.ret_1m),
      vs_cat_1w: diff(r.ret_1w, cat.ret_1w), vs_cat_1m: diff(r.ret_1m, cat.ret_1m),
    };
  }));
}

const diff = (a: number | null, b: number | null) => (a == null || b == null ? null : +(a - b).toFixed(2));

export async function marketContext() {
  const ids = ["NIFTY50", "NIFTYMID150", "NIFTYSMALL100"];
  const [indices, headlines] = await Promise.all([
    Promise.all(ids.map(async (id) => {
      const b = BENCHMARKS.find((x) => x.id === id)!;
      const r = await benchmarkReturns(b);
      return { index: b.label, week: r?.ret_1w ?? null, month: r?.ret_1m ?? null, ytd: r?.ret_ytd ?? null, source: r?.source ?? "unavailable" };
    })),
    weeklyHeadlines().catch(() => []),
  ]);
  return { indices, headlines };
}

/** Weekly job: numbers + market context -> Gemini -> Supabase (+ optional email). */
export async function runWeekly() {
  const funds = await activeFunds();
  if (!funds.length) throw new Error("No active funds. Add one from the dashboard.");

  const [stats, market] = await Promise.all([computeFundStats(funds), marketContext()]);

  // multi-week trend from previous snapshots
  const { data: history } = await db()
    .from("weekly_snapshots")
    .select("scheme_code, week_ending, ret_1w, bench_1w, cat_1w")
    .in("scheme_code", funds.map((f) => f.scheme_code))
    .order("week_ending", { ascending: false })
    .limit(funds.length * 6);

  const payload = {
    report_date: iso(new Date()),
    market: { index_moves_pct: market.indices, headlines: market.headlines.map((h) => `${h.title} (${h.source})`) },
    funds: stats.map((s) => ({
      ...s,
      previous_weeks: (history ?? []).filter((h) => h.scheme_code === s.scheme_code).slice(0, 4),
    })),
    notes: "All returns are % point-to-point on NAV/index level. vs_* fields = fund minus benchmark/category, in % points.",
  };

  const { report, model } = await writeReport(payload);

  const weekEnding = iso(new Date());
  const { data: rep, error } = await db().from("reports").insert({
    week_ending: weekEnding,
    verdict: report.verdict,
    verdict_reason: report.verdict_reason,
    market_summary: report.market_summary,
    market_context: market,
    ai_model: model,
  }).select().single();
  if (error) throw error;

  const rows = stats.map((s) => ({
    report_id: rep.id, week_ending: weekEnding,
    scheme_code: s.scheme_code, scheme_name: s.scheme_name, category: s.category,
    nav: s.nav, nav_date: s.nav_date,
    ret_1w: s.ret_1w, ret_1m: s.ret_1m, ret_ytd: s.ret_ytd,
    bench_label: s.bench_label, bench_1w: s.bench_1w, bench_1m: s.bench_1m, bench_ytd: s.bench_ytd,
    cat_1w: s.cat_1w, cat_1m: s.cat_1m, cat_ytd: s.cat_ytd, cat_peers: s.cat_peers,
    summary: report.funds.find((f) => String(f.scheme_code) === s.scheme_code)?.summary ?? "",
  }));
  const ins = await db().from("weekly_snapshots").insert(rows);
  if (ins.error) throw ins.error;

  await emailReport(rep.id, report, rows).catch((e) => console.warn("email failed", String(e)));
  return { report_id: rep.id, verdict: report.verdict, funds: rows.length, model };
}
