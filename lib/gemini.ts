// All AI work uses Gemini Flash (Google AI Studio REST API).
export const VERDICTS = ["No action needed", "One fund worth watching", "Consider reviewing your allocation"] as const;
export type Verdict = (typeof VERDICTS)[number];

export type AiReport = {
  market_summary: string;
  funds: { scheme_code: string; summary: string }[];
  verdict: Verdict;
  verdict_reason: string;
};

const schema = {
  type: "OBJECT",
  properties: {
    market_summary: { type: "STRING" },
    funds: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { scheme_code: { type: "STRING" }, summary: { type: "STRING" } }, required: ["scheme_code", "summary"] },
    },
    verdict: { type: "STRING", enum: [...VERDICTS] },
    verdict_reason: { type: "STRING" },
  },
  required: ["market_summary", "funds", "verdict", "verdict_reason"],
};

const SYSTEM = `You are a friendly personal-finance explainer writing Meera's Saturday-morning mutual fund report.
Meera is 28, not a finance professional, and dislikes jargon. Write in plain, warm, calm English. Use Indian context (₹, Nifty).
Rules:
- For EACH fund write EXACTLY three sentences: (1) how it did this week and this month in plain words with the % numbers;
  (2) how that compares with its benchmark index and with similar funds (category average) — say "ahead of" / "behind";
  (3) which market event(s) from the news/index moves most likely explain the gap, or say it moved with the market.
- Distinguish a broad market move (benchmark also fell/rose similarly) from a fund-specific move (fund diverges from benchmark AND category).
- Short-term moves of under ~1% vs benchmark are normal noise — say so, do not alarm her.
- Debt funds: judge on stability, not big gains.
- Verdict: "No action needed" if nothing stands out; "One fund worth watching" if exactly one fund lags its benchmark AND category meaningfully (e.g. >2% over 1 month or persistently across weeks);
  "Consider reviewing your allocation" only for multiple persistent laggards or a clear imbalance. verdict_reason must name the specific fund/reason in one or two sentences.
- market_summary: 2-3 sentences on how Nifty 50, Midcap 150 and Smallcap 100 moved this week and the key macro events.
- Never invent numbers; use only the data given. No buy/sell recommendations of specific new products. Avoid jargon (if unavoidable, explain it in brackets).`;

export async function writeReport(payload: unknown): Promise<{ report: AiReport; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
    const models = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-flash-latest", "gemini-3-flash-preview"].filter(Boolean) as string[];
  const errors: string[] = [];
  const attempts = [...new Set(models)].flatMap((m) => [m, m]); // each model twice
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    if (i > 0) await new Promise((r) => setTimeout(r, 2500));
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: "user", parts: [{ text: "This week's data (JSON):\n" + JSON.stringify(payload, null, 1) }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json", responseSchema: schema },
        }),
      });
      if (!res.ok) throw new Error(`Gemini ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const j = await res.json();
      const text = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
      const report = JSON.parse(text) as AiReport;
      if (!VERDICTS.includes(report.verdict)) report.verdict = "No action needed";
      return { report, model };
    } catch (e) {
      errors.push(String(e).slice(0, 160));
      console.warn(String(e));
    }
  }
  throw new Error("Gemini busy/unavailable, tried: " + errors.join(" | "));
}
