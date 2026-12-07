import { db } from "../lib/supabase";
import { loadReport } from "../lib/data";
import { BENCHMARKS } from "../lib/benchmarks";
import ReportView from "./components/ReportView";
import FundManager from "./components/FundManager";
import GenerateButton from "./components/GenerateButton";

export const dynamic = "force-dynamic";

export default async function Home() {
  let setupError = "";
  let funds: any[] = [], reports: any[] = [];
  let latest: Awaited<ReturnType<typeof loadReport>> = { report: null, snaps: [], trends: {} };
  try {
    const [f, r, l] = await Promise.all([
      db().from("funds").select("*").eq("active", true).order("created_at"),
      db().from("reports").select("id, week_ending, verdict, created_at").order("created_at", { ascending: false }).limit(20),
      loadReport(),
    ]);
    if (f.error) throw f.error;
    funds = f.data ?? []; reports = r.data ?? []; latest = l;
  } catch (e: any) { setupError = e?.message ?? String(e); }

  return (
    <>
      <h1>Good morning, Meera 👋</h1>
      <div className="mut">A plain-language check on your SIPs, every Saturday at 7:00 AM IST.</div>
      {setupError && <div className="card err">Setup issue: {setupError}. Check Supabase env vars and run supabase/schema.sql.</div>}

      <div style={{ margin: "16px 0" }}><GenerateButton /></div>

      {latest.report ? <ReportView {...latest} /> : <div className="card">No report yet — press the button above to create the first one.</div>}

      <h2>Manage your funds</h2>
      <FundManager funds={funds} benchmarks={BENCHMARKS.map(({ id, label }) => ({ id, label }))} />

      <h2>Past reports</h2>
      <div className="card">
        {reports.length ? reports.map((r) => (
          <div className="row" key={r.id}><a href={`/reports/${r.id}`}>Week ending {r.week_ending} (#{r.id})</a><span className="mut">{r.verdict}</span></div>
        )) : <span className="mut">None yet.</span>}
      </div>
    </>
  );
}
