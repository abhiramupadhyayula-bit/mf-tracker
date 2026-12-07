import { Pct, Spark } from "./fmt";

type Snap = Record<string, any>;

export default function ReportView({ report, snaps, trends }: { report: any; snaps: Snap[]; trends: Record<string, number[]> }) {
  const cls = report.verdict === "No action needed" ? "" : report.verdict === "One fund worth watching" ? "watch" : "review";
  const mc = report.market_context ?? {};
  return (
    <>
      <div className={`card verdict ${cls}`}>
        <div className="mut">Week ending {report.week_ending} · generated {new Date(report.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {report.ai_model}</div>
        <div className="v">{report.verdict}</div>
        <div>{report.verdict_reason}</div>
      </div>

      <h2>This week in the market</h2>
      <div className="idx">
        {(mc.indices ?? []).map((i: any) => (
          <div className="card" key={i.index}>
            <div className="mut">{i.index}</div>
            <div className="big"><Pct v={i.week} /></div>
            <div className="mut">1M <Pct v={i.month} /> · YTD <Pct v={i.ytd} /></div>
          </div>
        ))}
      </div>
      <div className="card">
        <p style={{ marginTop: 0 }}>{report.market_summary}</p>
        {mc.headlines?.length ? (
          <details><summary className="mut">Headlines used ({mc.headlines.length})</summary>
            <ul className="news">{mc.headlines.map((h: any, k: number) => <li key={k}><a href={h.url} target="_blank" rel="noreferrer">{h.title}</a> <span className="mut">{h.source}</span></li>)}</ul>
          </details>) : null}
      </div>

      <h2>Your funds</h2>
      <div className="grid">
        {snaps.map((s) => (
          <div className="card fund" key={s.scheme_code}>
            <h3>{s.scheme_name}</h3>
            <div className="mut">{s.category} · NAV ₹{Number(s.nav).toFixed(2)} ({s.nav_date}) · <span className="pill">{s.scheme_code}</span></div>
            <table>
              <thead><tr><th></th><th>1 week</th><th>1 month</th><th>YTD</th></tr></thead>
              <tbody>
                <tr><td><b>Your fund</b></td><td><Pct v={s.ret_1w} /></td><td><Pct v={s.ret_1m} /></td><td><Pct v={s.ret_ytd} /></td></tr>
                <tr><td>{s.bench_label}</td><td><Pct v={s.bench_1w} /></td><td><Pct v={s.bench_1m} /></td><td><Pct v={s.bench_ytd} /></td></tr>
                <tr><td>Category avg ({s.cat_peers})</td><td><Pct v={s.cat_1w} /></td><td><Pct v={s.cat_1m} /></td><td><Pct v={s.cat_ytd} /></td></tr>
              </tbody>
            </table>
            <p style={{ margin: "6px 0" }}>{s.summary}</p>
            <div className="mut">Weekly return trend:</div>
            <Spark values={trends[s.scheme_code] ?? []} />
          </div>
        ))}
      </div>
    </>
  );
}
