import { NextResponse } from "next/server";
import { runDaily, runWeekly } from "../../../../lib/pipeline";
import { db } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// "Generate now" button on the dashboard. Throttled to one run per 2 minutes.
export async function POST() {
  try {
    const { data } = await db().from("reports").select("created_at").order("created_at", { ascending: false }).limit(1);
    if (data?.[0] && Date.now() - new Date(data[0].created_at).getTime() < 120_000)
      return NextResponse.json({ ok: false, error: "A report was just generated. Try again in 2 minutes." }, { status: 429 });
    await runDaily().catch(() => null);
    return NextResponse.json({ ok: true, ...(await runWeekly()) });
  } catch (e) { return NextResponse.json({ ok: false, error: String(e) }, { status: 500 }); }
}
