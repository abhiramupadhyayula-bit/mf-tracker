# Meera's Mutual Fund Performance Tracker

A personal mutual fund intelligence system. It fetches live NAVs for Meera's funds from India's public MF data, computes **1-week / 1-month / YTD** returns, and compares each fund with its **benchmark index** and **category average**. It also pulls the week's market context (Nifty 50, Nifty Midcap 150, Nifty Smallcap 100 + macro news). **Gemini Flash** then writes a plain-language Saturday-morning report with one verdict: *No action needed* / *One fund worth watching* / *Consider reviewing your allocation*.

**Stack:** Next.js 15 (App Router) on Vercel · Supabase Postgres · Gemini Flash (Google AI Studio) · Vercel Cron

![Components Map](docs/components-map.png)

## Live data sources
| Need | Source | Notes |
|---|---|---|
| Fund NAV history | `api.mfapi.in/mf/{schemeCode}` | Free, mirrors AMFI daily NAVs |
| Category peers | `portal.amfiindia.com/spages/NAVAll.txt` | Every scheme grouped by SEBI category; we sample one Direct-Growth fund per AMC (max 6) and average their returns |
| Benchmark & market indices | Yahoo Finance chart API (`^NSEI`, `NIFTYMIDCAP150.NS`, `^CNXSC`, `NIFTYSMLCAP250.NS`, `^NDX`, `^GSPC`) | **Fallback:** NAV of an index fund that tracks the same index (e.g. Motilal Oswal Nifty Midcap 150 Index Fund). Debt funds use the category average, because CRISIL indices are not freely available |
| Market news | GNews API (if `GNEWS_API_KEY` set), else Google News RSS | Last 7 days: Nifty, mid/small caps, RBI/inflation/rupee, US markets |
| AI | Gemini Flash (`gemini-2.5-flash`, falls back to `gemini-flash-latest`) | Structured JSON output with an enum-constrained verdict |

## How it works
1. **Daily cron** (`/api/cron/daily`, 22:00 IST): stores the latest NAV of every active fund in `daily_navs`.
2. **Saturday cron** (`/api/cron/weekly`, 07:00 IST): `lib/pipeline.ts → runWeekly()`
   - per fund: returns, benchmark returns, category average, and the gap in % points (`vs_bench_1w`, `vs_cat_1m`, ...)
   - market context: index moves + de-duplicated headlines
   - previous 4 weekly snapshots (trend), so Gemini can tell a one-off dip from a persistent laggard
   - Gemini writes a **3-sentence summary per fund** (performance → benchmark/category comparison → market event explaining the gap), a market summary and the verdict with a specific reason
   - saved to `reports` + `weekly_snapshots` (multi-week tracking, shown as a sparkline); optionally emailed via Resend
3. **Dashboard** (`/`): the latest report, index cards, fund cards (fund vs benchmark vs category), a **Generate now** button, past reports, and the **Manage funds** form.
4. **Add / remove funds without code changes:** enter an AMFI scheme code in the form → `/api/funds` validates it live against mfapi.in, auto-detects category and benchmark (or you can pick one), and stores it in Supabase. Remove = soft delete.

## Deploy (about 15 minutes)
1. **Supabase:** create a project → SQL Editor → paste and run `supabase/schema.sql` (creates the tables and seeds Meera's 5 funds). Copy the **Project URL** and the **service_role key** (Settings → API).
2. **Gemini key:** https://aistudio.google.com/apikey
3. **GitHub:** push this folder to a new public repo.
4. **Vercel:** New Project → import the repo → add Environment Variables from `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `CRON_SECRET`; optional `GEMINI_MODEL`, `GNEWS_API_KEY`, `RESEND_API_KEY`, `REPORT_EMAIL_TO`) → Deploy.
5. Open the site → click **Generate this week's report now** so there is data at submission time.

Local: `cp .env.example .env.local`, fill it in, `npm install && npm run dev`.

## Seeded funds (Meera's five SIPs, all Direct-Growth)
| Code | Fund | Benchmark |
|---|---|---|
| 120716 | UTI Nifty 50 Index Fund | Nifty 50 |
| 118989 | HDFC Mid Cap Fund | Nifty Midcap 150 |
| 125497 | SBI Small Cap Fund | Nifty Smallcap 250 |
| 120062 | HSBC Short Duration Fund | Short-duration debt (category average) |
| 149219 | ICICI Prudential NASDAQ 100 Index Fund (international) | NASDAQ 100 |

## Project structure
```
app/page.tsx                 dashboard (server component)
app/reports/[id]/page.tsx    past report
app/components/*             ReportView, FundManager (form), GenerateButton, sparkline
app/api/funds                GET / POST (add by scheme code) / DELETE
app/api/cron/daily|weekly    Vercel Cron endpoints (Bearer CRON_SECRET)
app/api/report/generate      manual run (throttled to 1 run / 2 min)
lib/mfapi.ts returns.ts      NAV fetch + return maths
lib/category.ts              AMFI category average
lib/benchmarks.ts            index data + fallbacks + default benchmark mapping
lib/news.ts                  GNews / Google News RSS
lib/gemini.ts                prompt + JSON schema
lib/pipeline.ts              daily + weekly orchestration
supabase/schema.sql          tables + seed
vercel.json                  cron schedules
```

## Limitations
- Yahoo index levels are price indices (not TRI), so funds can look slightly "ahead" because of dividends. An index-fund NAV proxy is used if Yahoo blocks the request.
- The category average is a sample (≤6 AMCs), not the full category.
- International fund returns are in INR (NAV), and the NASDAQ 100 is in USD, so currency moves show up in the gap. Gemini is told about this through the data notes.
