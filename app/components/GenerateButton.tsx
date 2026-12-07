"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function GenerateButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const r = await fetch("/api/report/generate", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok || !j.ok) return setErr(j.error ?? `Failed (${r.status})`);
    router.refresh();
  }
  return (
    <div>
      <button onClick={go} disabled={busy}>{busy ? "Fetching NAVs, indices, news & asking Gemini… (~30-60s)" : "Generate this week's report now"}</button>
      {err && <div className="err">{err}</div>}
    </div>
  );
}
