// Busca do PDF do manual sem IA: página HTML de resultados do DuckDuckGo
// (sem chave). Não gasta a cota da Groq — a busca embutida da Groq injeta as
// páginas achadas na conversa e estoura os 8 mil tokens/min do plano grátis.

import type { AutoCurationCar } from "@/lib/domain/auto-curation";

export type SearchResult = { url: string; title: string };

const decodeEntities = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .trim();

/** Links dos resultados (sem anúncios), já sem o redirecionamento do buscador. */
export function parseDuckDuckGoHtml(html: string): SearchResult[] {
  const out: SearchResult[] = [];
  for (const m of html.matchAll(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    let url = m[1].replace(/&amp;/g, "&");
    const redirect = url.match(/[?&]uddg=([^&]+)/);
    if (redirect) url = decodeURIComponent(redirect[1]);
    if (url.startsWith("//")) url = `https:${url}`;
    // Anúncios passam pelo y.js do próprio buscador.
    if (!url.startsWith("https://") || /duckduckgo\.com\/y\.js/.test(url)) continue;
    out.push({ url, title: decodeEntities(m[2]) });
  }
  return out;
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/**
 * Ordena os PDFs pelo quanto parecem o manual deste carro: modelo certo
 * (obrigatório), português do Brasil, ano, site da montadora.
 */
export function rankManualResults(car: AutoCurationCar, results: readonly SearchResult[]): SearchResult[] {
  const model = slug(car.model);
  const make = slug(car.make);
  const year = String(car.year);
  const yy = year.slice(2);
  return results
    .filter((r) => /\.pdf($|[?#])/i.test(r.url))
    .map((r) => {
      const url = r.url.toLowerCase();
      const host = new URL(r.url).hostname.toLowerCase();
      const hay = slug(`${r.url} ${r.title}`);
      let score = 0;
      if (!hay.includes(model)) return { r, score: -Infinity };
      if (/pt[_-]?br|\/pt\/|portugues/.test(url) || host.endsWith(".br")) score += 6;
      if (/[_/-](es|en)[_/-]|es[_-]ar|owners-manual|\/en\//.test(url)) score -= 6;
      if (url.includes(year) || new RegExp(`my${yy}\\b`).test(url)) score += 4;
      if (host.includes(make)) score += 3;
      if (/ficha|catalogo|brochure|folheto/.test(url)) score -= 4;
      return { r, score };
    })
    .filter((x) => x.score > -Infinity)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);
}

export async function searchManualPdfs(car: AutoCurationCar): Promise<SearchResult[]> {
  const queries = [
    `manual do proprietário ${car.make} ${car.model} ${car.year} filetype:pdf`,
    `manual ${car.make} ${car.model} ${car.year} pdf pt_BR`,
  ];
  const seen = new Set<string>();
  const all: SearchResult[] = [];
  for (const q of queries) {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
        "accept-language": "pt-BR,pt;q=0.9",
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) continue;
    for (const r of parseDuckDuckGoHtml(await res.text())) {
      if (!seen.has(r.url)) {
        seen.add(r.url);
        all.push(r);
      }
    }
    if (rankManualResults(car, all).length >= 3) break;
  }
  return rankManualResults(car, all).slice(0, 5);
}
