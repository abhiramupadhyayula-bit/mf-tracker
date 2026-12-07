import { NextRequest, NextResponse } from "next/server";
import { runDaily, runWeekly } from "../../../../lib/pipeline";
import { isCron } from "../../../../lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Every Saturday 07:00 IST (01:30 UTC) - see vercel.json
export async function GET(req: NextRequest) {
  if (!isCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await runDaily().catch(() => null);
    return NextResponse.json({ ok: true, ...(await runWeekly()) });
  } catch (e) { return NextResponse.json({ ok: false, error: String(e) }, { status: 500 }); }
}
