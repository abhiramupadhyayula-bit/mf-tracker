import { db } from "./supabase";

export async function loadReport(id?: number) {
  let q = db().from("reports").select("*").order("created_at", { ascending: false }).limit(1);
  if (id) q = db().from("reports").select("*").eq("id", id).limit(1);
  const { data: reps } = await q;
  const report = reps?.[0] ?? null;
  if (!report) return { report: null, snaps: [], trends: {} as Record<string, number[]> };
  const { data: snaps } = await db().from("weekly_snapshots").select("*").eq("report_id", report.id).order("id");
  const codes = (snaps ?? []).map((s) => s.scheme_code);
  const { data: hist } = await db().from("weekly_snapshots").select("scheme_code, report_id, ret_1w")
    .in("scheme_code", codes.length ? codes : ["-"]).lte("report_id", report.id).order("report_id", { ascending: true });
  const trends: Record<string, number[]> = {};
  for (const h of hist ?? []) (trends[h.scheme_code] ??= []).push(Number(h.ret_1w ?? 0));
  for (const k in trends) trends[k] = trends[k].slice(-12);
  return { report, snaps: snaps ?? [], trends };
}
