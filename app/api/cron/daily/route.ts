import { NextRequest, NextResponse } from "next/server";
import { runDaily } from "../../../../lib/pipeline";
import { isCron } from "../../../../lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!isCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { return NextResponse.json({ ok: true, navs: await runDaily() }); }
  catch (e) { return NextResponse.json({ ok: false, error: String(e) }, { status: 500 }); }
}
