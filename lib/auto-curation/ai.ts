// Chamadas à Groq da curadoria automática. Import sob demanda de lib/ai/groq
// (ele exige GROQ_API_KEY ao carregar). A IA só lê o que a fonte diz: tudo
// que não está explícito volta null e fica "sem dado" para o cliente.

import type { AutoCurationCar, ExtractedFluid, LocatedItem } from "@/lib/domain/auto-curation";
import { carName } from "@/lib/domain/auto-curation";
import { BAY_ITEMS } from "@/lib/domain/curation";

async function client() {
  return import("@/lib/ai/groq");
}

/** JSON da resposta, mesmo quando o modelo embrulha em ```json ou texto. */
export function parseJsonLoose<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  // Modelos com raciocínio (Qwen) podem mandar <think>…</think> antes.
  raw = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  const start = body.search(/[[{]/);
  if (start === -1) return null;
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  const end = body.lastIndexOf(close);
  if (end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 1. Achar o manual (busca na web do groq/compound)
// ---------------------------------------------------------------------------

export type ManualCandidate = { title: string; url: string };

export async function searchOwnerManual(car: AutoCurationCar): Promise<ManualCandidate[]> {
  const { groq, SEARCH_MODEL, webSearchParams } = await client();
  const versions = car.versions.length ? ` (versões: ${car.versions.join(", ")})` : "";
  const completion = await groq.chat.completions.create({
    model: SEARCH_MODEL,
    temperature: 0,
    ...(webSearchParams(SEARCH_MODEL) as object),
    messages: [
      {
        role: "system",
        content:
          "Você encontra na web o PDF do manual do proprietário de carros vendidos no Brasil, em português. Prefira o site oficial da montadora; depois, repositórios de manuais. Só devolva links que você viu nos resultados da busca, nunca invente URL.",
      },
      {
        role: "user",
        content: `Ache o manual do proprietário em PDF do ${carName(car)} ${car.fuel}${versions}, ano-modelo ${car.year} (ou o mais próximo da mesma geração).

Responda só com JSON: {"manuals":[{"title":"nome do manual","url":"https://... (link direto do PDF, se houver)"}]} com até 5 itens, do mais confiável para o menos. Prefira links que terminam em .pdf (arquivo do manual), não páginas que só exibem o manual.`,
      },
    ],
  });
  const parsed = parseJsonLoose<{ manuals?: ManualCandidate[] }>(
    completion.choices[0]?.message?.content,
  );
  return (parsed?.manuals ?? [])
    .filter((m) => typeof m?.url === "string" && m.url.startsWith("https://"))
    .slice(0, 5)
    .map((m) => ({ title: String(m.title || "Manual do proprietário").slice(0, 160), url: m.url }));
}

// ---------------------------------------------------------------------------
// 2. Fluidos a partir do texto das páginas do manual
// ---------------------------------------------------------------------------

export type FluidExtraction = {
  fluids: ExtractedFluid[];
  cylinders: number | null;
  /** Este manual é mesmo deste carro/motor? (proteção contra manual errado) */
  matchesCar: boolean;
  uncertain: string[];
  quotes: { fluidType: string; quote: string }[];
};

const FLUID_SYSTEM = `Você extrai especificações de fluidos de um manual do proprietário de carro.
Regras:
- Use só o que está escrito no texto. Se não estiver explícito, use null. Nunca estime.
- Volumes em mililitros (2,7 litros = 2700). Intervalos em km e em meses.
- Quando o manual tiver vários motores, use SÓ os valores do motor pedido.
- "pages" = números das páginas (marcadas como [página N]) de onde tirou os valores.
- Para cada fluido, "quote" = trecho exato do texto que comprova a especificação.
- Responda só com o JSON pedido.`;

export async function extractFluidsFromManual(
  car: AutoCurationCar,
  pagesText: string,
): Promise<FluidExtraction> {
  const { groq, CURATION_MODEL } = await client();
  const completion = await groq.chat.completions.create({
    model: CURATION_MODEL,
    temperature: 0,
    max_completion_tokens: 3000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: FLUID_SYSTEM },
      {
        role: "user",
        content: `Carro: ${carName(car)}, combustível ${car.fuel}${car.turbo ? ", turbo" : ""}.

Texto do manual:
"""
${pagesText}
"""

Formato:
{
  "matchesCar": boolean,
  "cylinders": number | null,
  "fluids": [{
    "fluidType": "oil" | "brake" | "coolant" | "washer",
    "specification": string | null,
    "viscosity": string | null,
    "volumeMl": number | null,
    "volumeWithFilterMl": number | null,
    "volumeWithAcMl": number | null,
    "intervalKm": number | null,
    "intervalMonths": number | null,
    "checkIntervalKm": number | null,
    "warnings": string | null,
    "pages": string,
    "quote": string
  }],
  "uncertain": string[]
}
"specification" é o tipo do fluido como o manual diz (ex.: "Óleo sintético SAE 5W-30 API SN", "DOT 4", "Aditivo orgânico concentrado + água desmineralizada 50%", "Água + detergente para para-brisa").`,
      },
    ],
  });
  const parsed = parseJsonLoose<{
    matchesCar?: boolean;
    cylinders?: number | null;
    fluids?: (ExtractedFluid & { quote?: string })[];
    uncertain?: string[];
  }>(completion.choices[0]?.message?.content);
  const fluids = parsed?.fluids ?? [];
  return {
    fluids,
    cylinders: typeof parsed?.cylinders === "number" ? parsed.cylinders : null,
    matchesCar: parsed?.matchesCar !== false,
    uncertain: parsed?.uncertain ?? [],
    quotes: fluids
      .filter((f) => f.quote)
      .map((f) => ({ fluidType: f.fluidType, quote: String(f.quote).slice(0, 400) })),
  };
}

/**
 * Sem PDF: a busca na web responde os fluidos com a fonte. Só fluidos (sem
 * figura, então sem mapa do cofre).
 */
export async function researchFluidsOnWeb(
  car: AutoCurationCar,
): Promise<(FluidExtraction & { source: ManualCandidate | null }) | null> {
  const { groq, SEARCH_MODEL, webSearchParams } = await client();
  const completion = await groq.chat.completions.create({
    model: SEARCH_MODEL,
    temperature: 0,
    ...(webSearchParams(SEARCH_MODEL) as object),
    messages: [
      { role: "system", content: `${FLUID_SYSTEM}\n- Pesquise na web; prefira o manual do proprietário e o site da montadora. Informe a URL da fonte usada.` },
      {
        role: "user",
        content: `Quais os fluidos (óleo do motor, fluido de freio, arrefecimento, lavador do para-brisa) do ${carName(car)} ${car.fuel}${car.turbo ? " turbo" : ""} vendido no Brasil? Especificação, capacidades em mL, intervalos de troca.

Responda só com JSON: {"source":{"title":string,"url":string},"cylinders":number|null,"fluids":[{"fluidType":"oil"|"brake"|"coolant"|"washer","specification":string|null,"viscosity":string|null,"volumeMl":number|null,"volumeWithFilterMl":number|null,"volumeWithAcMl":number|null,"intervalKm":number|null,"intervalMonths":number|null,"checkIntervalKm":number|null,"warnings":string|null,"pages":"","quote":string}],"uncertain":string[]}`,
      },
    ],
  });
  const parsed = parseJsonLoose<{
    source?: ManualCandidate;
    cylinders?: number | null;
    fluids?: (ExtractedFluid & { quote?: string })[];
    uncertain?: string[];
  }>(completion.choices[0]?.message?.content);
  if (!parsed) return null;
  const fluids = parsed.fluids ?? [];
  const source =
    parsed.source && typeof parsed.source.url === "string" && parsed.source.url.startsWith("https://")
      ? { title: String(parsed.source.title || "Fonte na web").slice(0, 160), url: parsed.source.url }
      : null;
  return {
    source,
    fluids,
    cylinders: typeof parsed.cylinders === "number" ? parsed.cylinders : null,
    matchesCar: true,
    uncertain: parsed.uncertain ?? [],
    quotes: fluids
      .filter((f) => f.quote)
      .map((f) => ({ fluidType: f.fluidType, quote: String(f.quote).slice(0, 400) })),
  };
}

// ---------------------------------------------------------------------------
// 3. Itens na figura do cofre (visão)
// ---------------------------------------------------------------------------

/** Como cada item costuma aparecer na legenda dos manuais. */
const LEGEND_SYNONYMS: Record<string, string> = {
  washer: "reservatório do fluido/líquido do lavador ou limpador do para-brisa",
  coolant: "reservatório de expansão / do líquido de arrefecimento ou resfriamento",
  oil_dipstick:
    "vareta (de nível) do óleo; se a legenda só diz \"Óleo do motor\" (sem separar vareta e tampa), use este código",
  oil_cap: "tampa / bocal de abastecimento do óleo (só quando a legenda separa da vareta)",
  brake: "reservatório do fluido de freio(s)",
  air_filter: "filtro de ar / filtro-limpador de ar",
  battery: "bateria (o bloco da bateria)",
  battery_remote_terminal: "terminal positivo remoto / pontos de conexão da bateria / bornes para partida auxiliar",
  fuse_box: "caixa de fusíveis do compartimento do motor",
};

export async function locateBayItems(
  jpegBase64: string,
  legendText: string,
): Promise<LocatedItem[]> {
  const { groq, VISION_MODEL } = await client();
  const items = BAY_ITEMS.map((b) => `- "${b.item}": ${LEGEND_SYNONYMS[b.item] ?? b.label}`).join("\n");
  const completion = await groq.chat.completions.create({
    model: VISION_MODEL,
    temperature: 0,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Página do manual do proprietário com a figura do compartimento do motor (capô aberto). Os itens são indicados por NÚMEROS ligados por uma LINHA até a peça. Legenda (texto da página):
"""
${legendText.slice(0, 2000)}
"""

Passos:
1. Pela legenda, descubra qual número corresponde a cada código abaixo (use só os que a legenda cita):
${items}
2. Para cada número, ache a PEÇA: se houver linha indicadora, siga do número até a PONTA da linha; se o número estiver num círculo sem linha, a peça é a que está colada ao número. Dê a posição da PEÇA, nunca a do número. Se a página tiver mais de uma figura, use só a figura geral do cofre (a maior, com os números da legenda).
3. Dê também o retângulo da figura (a foto/desenho do cofre, sem o texto da página).

Coordenadas em % da IMAGEM INTEIRA: xPct 0 = borda esquerda, 100 = direita; yPct 0 = topo, 100 = base.
Responda só com JSON:
{"figureBox":{"x0":number,"y0":number,"x1":number,"y1":number},"items":[{"item":string,"figureRef":number,"xPct":number,"yPct":number}]}`,
          },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpegBase64}` } },
        ],
      },
    ],
  });
  const parsed = parseJsonLoose<{
    figureBox?: { x0: number; y0: number; x1: number; y1: number };
    items?: LocatedItem[];
  }>(completion.choices[0]?.message?.content);
  return toFigureCoordinates(parsed?.items ?? [], parsed?.figureBox);
}

/**
 * A IA responde em % da página; o cofre usa % da figura. Converte pelo
 * retângulo da figura quando ele é plausível.
 */
export function toFigureCoordinates(
  items: readonly LocatedItem[],
  box?: { x0: number; y0: number; x1: number; y1: number },
): LocatedItem[] {
  const ok =
    box &&
    [box.x0, box.y0, box.x1, box.y1].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
    box.x1 - box.x0 >= 10 &&
    box.y1 - box.y0 >= 10;
  if (!ok) return [...items];
  return items.map((it) => ({
    ...it,
    xPct: ((it.xPct - box.x0) / (box.x1 - box.x0)) * 100,
    yPct: ((it.yPct - box.y0) / (box.y1 - box.y0)) * 100,
  }));
}
