# Walkthrough video script (~5 minutes)

Record your screen with Loom or OBS, keep your face cam on if you can, and say it in your own words.

**0:00 Problem (30s)**
"Meera has 5 SIPs. Her app only shows NAV and absolute returns. She can't tell if a dip is the market or her fund. So I built a tracker that compares each fund with its benchmark and category, adds market news, and has Gemini explain it in plain English every Saturday."

**0:30 Components Map (60s)**: show `docs/components-map.png`
- Left: live public data — mfapi.in (NAVs), AMFI NAVAll (category peers), Yahoo Finance (indices), news.
- Middle: the `lib/` modules → `pipeline.ts` orchestrates them; Vercel Cron triggers a daily run and a Saturday 7 AM run.
- Gemini Flash returns structured JSON (summaries + one of 3 verdicts).
- Supabase stores funds, daily NAVs, reports and weekly snapshots → trends.

**1:30 Live demo (2 min)**: on the Vercel URL
1. Click **Generate this week's report now**, and explain that it fetches NAVs, indices and news, then calls Gemini.
2. The verdict banner and its reason.
3. Market cards: Nifty 50 / Midcap 150 / Smallcap 100 for the week.
4. One fund card: the fund vs benchmark vs category table, then read the 3-sentence summary aloud.
5. **Manage funds:** add a scheme code (e.g. `147622` Motilal Oswal Midcap 150 Index) → it validates live and appears. Remove it. "No code change needed."
6. Past reports + the sparkline (multi-week tracking).

**3:30 Code tour (60s)**
- `lib/returns.ts`: 1W/1M/YTD = latest NAV vs NAV on or before the date 7 days / 1 month back / 31 Dec.
- `lib/category.ts`: one Direct-Growth fund per AMC in the same SEBI category → average.
- `lib/benchmarks.ts`: Yahoo first, index-fund NAV as fallback.
- `lib/gemini.ts`: the prompt rules (3 sentences, market vs fund-specific, noise under 1%) + `responseSchema` with the verdict enum.
- `vercel.json` crons, and Supabase in the dashboard (the tables).

**4:30 Wrap (30s)**
Limitations (price index vs TRI, sampled category average) and next steps (WhatsApp delivery, SIP amounts for ₹ gains, XIRR).
