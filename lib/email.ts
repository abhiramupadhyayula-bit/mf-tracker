// Optional Saturday delivery by email (Resend). Skipped silently if not configured.
import type { AiReport } from "./gemini";

export async function emailReport(id: number, r: AiReport, rows: { scheme_name: string; summary: string }[]) {
  const key = process.env.RESEND_API_KEY, to = process.env.REPORT_EMAIL_TO;
  if (!key || !to) return;
  const html = `<h2>Your Saturday fund report</h2>
<p><b>${r.verdict}</b> — ${r.verdict_reason}</p><p>${r.market_summary}</p>
${rows.map((x) => `<h4>${x.scheme_name}</h4><p>${x.summary}</p>`).join("")}`;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "MF Tracker <onboarding@resend.dev>", to: [to], subject: `Fund report #${id}: ${r.verdict}`, html }),
  });
}
