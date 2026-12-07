import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../lib/supabase";
import { getScheme } from "../../../lib/mfapi";
import { benchmarkById, defaultBenchmark } from "../../../lib/benchmarks";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await db().from("funds").select("*").eq("active", true).order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// Add a fund by AMFI scheme code - validated live against mfapi.in
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const code = String(body.scheme_code ?? "").trim();
  if (!/^\d{4,7}$/.test(code)) return NextResponse.json({ error: "Scheme code must be 4-7 digits (e.g. 120716)" }, { status: 400 });
  try {
    const s = await getScheme(code);
    const benchmark_id = benchmarkById(body.benchmark_id)?.id ?? defaultBenchmark(s.meta.scheme_category, s.meta.scheme_name);
    const row = {
      scheme_code: code, scheme_name: s.meta.scheme_name, category: s.meta.scheme_category,
      fund_house: s.meta.fund_house, benchmark_id, active: true,
    };
    const { error } = await db().from("funds").upsert(row);
    if (error) throw error;
    return NextResponse.json({ ok: true, fund: row, latest_nav: s.series[0] });
  } catch (e) {
    return NextResponse.json({ error: String(e).replace(/^Error: /, "") }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("scheme_code");
  if (!code) return NextResponse.json({ error: "scheme_code required" }, { status: 400 });
  const { error } = await db().from("funds").update({ active: false }).eq("scheme_code", code);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
