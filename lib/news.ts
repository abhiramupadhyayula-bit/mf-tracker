// Weekly market news: GNews API if a key is set, otherwise Google News RSS (no key).
export type Headline = { title: string; source: string; url: string; publishedAt: string };

const QUERIES = [
  "Nifty Sensex week",
  "Indian stock market midcap smallcap",
  "RBI inflation rupee bond yields",
  "Nasdaq US stocks Fed",
];

async function gnews(q: string, key: string): Promise<Headline[]> {
  const from = new Date(Date.now() - 7 * 864e5).toISOString();
  const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(q)}&lang=en&country=in&max=5&from=${from}&apikey=${key}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`GNews HTTP ${res.status}`);
  const j = await res.json();
  return (j.articles ?? []).map((a: any) => ({ title: a.title, source: a.source?.name ?? "", url: a.url, publishedAt: a.publishedAt }));
}

const decode = (s: string) =>
  s.replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

async function googleRss(q: string): Promise<Headline[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:7d")}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetch(url, { cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 (mf-tracker)" } });
  if (!res.ok) throw new Error(`Google News HTTP ${res.status}`);
  const xml = await res.text();
  const items = xml.split("<item>").slice(1, 6);
  return items.map((it) => {
    const g = (tag: string) => decode(it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? "");
    return { title: g("title"), source: g("source"), url: g("link"), publishedAt: g("pubDate") };
  }).filter((h) => h.title);
}

export async function weeklyHeadlines(): Promise<Headline[]> {
  const key = process.env.GNEWS_API_KEY;
  const settled = await Promise.allSettled(QUERIES.map(async (q) => {
    if (key) { try { return await gnews(q, key); } catch (e) { console.warn(String(e)); } }
    return googleRss(q);
  }));
  const all = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  const seen = new Set<string>();
  return all.filter((h) => { const k = h.title.toLowerCase().slice(0, 60); return seen.has(k) ? false : (seen.add(k), true); }).slice(0, 16);
}
