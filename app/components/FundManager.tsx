"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Fund = { scheme_code: string; scheme_name: string; category: string | null; benchmark_id: string | null };

export default function FundManager({ funds, benchmarks }: { funds: Fund[]; benchmarks: { id: string; label: string }[] }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [bench, setBench] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const r = await fetch("/api/funds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scheme_code: code, benchmark_id: bench || undefined }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error });
    setMsg({ ok: true, text: `Added ${j.fund.scheme_name}` }); setCode(""); router.refresh();
  }
  async function remove(c: string) {
    if (!confirm("Stop tracking this fund?")) return;
    await fetch(`/api/funds?scheme_code=${c}`, { method: "DELETE" }); router.refresh();
  }
  return (
    <div className="card">
      <form className="add" onSubmit={add}>
        <input placeholder="AMFI scheme code e.g. 120716" value={code} onChange={(e) => setCode(e.target.value)} required />
        <select value={bench} onChange={(e) => setBench(e.target.value)}>
          <option value="">Benchmark: auto-detect</option>
          {benchmarks.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
        <button disabled={busy}>{busy ? "Checking…" : "Add fund"}</button>
      </form>
      <div className="mut" style={{ marginTop: 6 }}>Find scheme codes at <a href="https://www.mfapi.in" target="_blank" rel="noreferrer">mfapi.in</a> or AMFI. No code changes needed.</div>
      {msg && <div className={msg.ok ? "ok" : "err"}>{msg.text}</div>}
      <div style={{ marginTop: 10 }}>
        {funds.map((f) => (
          <div className="row" key={f.scheme_code}>
            <div><b>{f.scheme_name}</b><div className="mut">{f.scheme_code} · {f.category} · benchmark {benchmarks.find((b) => b.id === f.benchmark_id)?.label ?? "auto"}</div></div>
            <button className="ghost" onClick={() => remove(f.scheme_code)}>Remove</button>
          </div>
        ))}
      </div>
    </div>
  );
}
