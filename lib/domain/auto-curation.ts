// Curadoria automática — regras puras (sem banco, sem IA), testáveis.
//
// Um job = um carro (marca, modelo-base, ano, cilindrada, combustível,
// turbo). O código do motor e do layout inclui modelo e ano de propósito: o
// layout do cofre fica preso ao motor (engines.layout_id), então dividir o
// motor entre modelos daria a um carro o cofre de outro.

import type { BayItem, BayPoint } from "./bay-positions";
import {
  BAY_ITEMS,
  baseModel,
  type CurationFile,
  type CurationFluid,
  emptyCuration,
  pointFromFigureClick,
} from "./curation";
import { TRACKED_FLUIDS, type TrackedFluidCode } from "./fluids";
import { aspirationFromVersion } from "./engine-match";

export const AUTO_CURATION_FUELS = ["flex", "gasoline", "ethanol", "diesel"] as const;
export type AutoCurationFuel = (typeof AUTO_CURATION_FUELS)[number];

/** Quem publicou, em curations.published_by_email. */
export const AUTO_CURATION_ACTOR = "ia:auto-curation";

export type AutoCurationCar = {
  make: string;
  model: string;
  year: number;
  engineDisplacement: string;
  fuel: AutoCurationFuel;
  turbo: boolean;
  versions: string[];
};

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");

const titleCase = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/**
 * Carro do cadastro → carro do job, ou o motivo de não dar para curar
 * sozinho (sem cilindrada/combustível o vínculo nunca acontece).
 */
export function carFromVehicle(v: {
  make: string;
  model: string;
  year: number;
  version: string | null;
  engineDisplacement: string | null;
  fuel: string | null;
}): { ok: true; car: AutoCurationCar } | { ok: false; reason: string } {
  const displacement = v.engineDisplacement?.trim() ?? "";
  if (!/^\d\.\d$/.test(displacement)) return { ok: false, reason: "sem cilindrada" };
  if (!(AUTO_CURATION_FUELS as readonly string[]).includes(v.fuel ?? "")) {
    return { ok: false, reason: "combustível fora do escopo" };
  }
  return {
    ok: true,
    car: {
      make: titleCase(v.make),
      model: titleCase(baseModel(v.model)),
      year: v.year,
      engineDisplacement: displacement,
      fuel: v.fuel as AutoCurationFuel,
      turbo: aspirationFromVersion(v.version) === "turbo",
      versions: v.version?.trim() ? [v.version.trim()] : [],
    },
  };
}

export function dedupeKey(car: AutoCurationCar) {
  return [
    slug(car.make),
    slug(car.model),
    car.year,
    car.engineDisplacement,
    car.fuel,
    car.turbo ? "turbo" : "na",
  ].join("|");
}

/** Ex.: chevrolet-cruze-2018-1.4-flex (o mesmo para motor e layout). */
export function autoCode(car: AutoCurationCar) {
  return slug(
    `${car.make}-${car.model}-${car.year}-${car.engineDisplacement}${car.turbo ? "-turbo" : ""}-${car.fuel}`,
  );
}

export function carName(car: AutoCurationCar) {
  return `${car.make} ${car.model} ${car.year} ${car.engineDisplacement}${car.turbo ? " Turbo" : ""}`;
}

// ---------------------------------------------------------------------------
// Páginas do manual
// ---------------------------------------------------------------------------

export type ManualPages = {
  /** Página com a figura do cofre (1 = primeira). 0 = não achou. */
  figurePage: number;
  legendPage: number;
  /** Páginas com capacidades, lubrificantes e manutenção, por relevância. */
  fluidPages: number[];
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Termos com peso. Calibrado no manual real do Cruze 2018 (GM): a figura
// fica numa página quase sem texto ("Visão geral do compartimento do
// motor") e a legenda numerada vem na página seguinte.
type Term = [RegExp, number];
const FIGURE_TITLE: Term[] = [
  [/visao geral do (compartimento do motor|cofre)/g, 10],
  [/vista do (compartimento|cofre)/g, 8],
  // Fiat: figura do cofre numerada na abertura de "Verificação dos níveis".
  [/verificacao dos niveis/g, 8],
  [/vao do motor/g, 3],
  [/compartimento do motor/g, 2],
  [/cofre do motor/g, 2],
];
/** Só "compartimento do motor" no meio do texto não basta (ex.: página de lavagem). */
const MIN_FIGURE_TITLE = 4;
const LEGEND_ITEMS: RegExp[] = [
  /(reservatorio|liquido|fluido) d[oe]s? (fluido |liquido )?(d[oe]s? )?(lavador|limpador)/,
  /reservatorio de expansao|liquido de (arrefecimento|resfriamento)/,
  /vareta (de nivel |do nivel |de verificacao )?(de |do )?oleo|vareta de verificacao/,
  /fluido d[oe]s? freios?/,
  /bateria/,
  /tampa (de abastecimento )?(de |do )?oleo|oleo do motor|bocal de enchimento/,
  /filtro (de ar|\/limpador de ar)/,
  /caixa de fusiveis/,
];
const FLUID_TERMS: Term[] = [
  [/capacidades de fluidos|capacidades e especificacoes|abastecimentos/g, 8],
  [/fluidos e lubrificantes recomendados|lubrificantes recomendados|fluidos recomendados/g, 8],
  [/sae ?\d+w-? ?\d+/g, 4],
  [/api[ -]?s[lmnp]\b|dexos|acea|ilsac/g, 3],
  [/dot ?[345]/g, 4],
  [/aditivo|liquido de arrefecimento|sistema de arrefecimento/g, 2],
  [/oleo (do|para) motor/g, 2],
  [/\d+[.,]\d+ ?(litros|l\b)/g, 2],
  [/plano de manutencao|revisoes? programadas?/g, 2],
  [/capacidades?/g, 1],
  [/lavador/g, 1],
];

const weighted = (text: string, terms: Term[]) =>
  terms.reduce((n, [re, w]) => n + (text.match(re)?.length ?? 0) * w, 0);
/** Quantos itens diferentes do cofre a página cita (legenda). */
const legendItems = (text: string) => LEGEND_ITEMS.filter((re) => re.test(text)).length;
/** Sumário e índice remissivo citam tudo: linhas pontilhadas "Fluido . . . . 245". */
const isIndex = (text: string) => (text.match(/\. \. \. \./g)?.length ?? 0) >= 5;

/**
 * Acha as páginas úteis do manual pelo texto. A figura do cofre é a página
 * com o título da vista do compartimento e a legenda dos itens na mesma
 * página ou na seguinte. Páginas de fluidos vêm por relevância (a mais
 * útil primeiro), porque o texto enviado à IA tem limite.
 */
export function classifyManualPages(pages: readonly string[]): ManualPages {
  const texts = pages.map(norm);
  let figurePage = 0;
  let legendPage = 0;
  let best = 0;
  texts.forEach((t, i) => {
    if (isIndex(t)) return;
    const title = weighted(t, FIGURE_TITLE);
    if (title < MIN_FIGURE_TITLE) return;
    const here = legendItems(t);
    const next = isIndex(texts[i + 1] ?? "") ? 0 : legendItems(texts[i + 1] ?? "");
    const legend = Math.max(here, next);
    if (legend < 3) return;
    // Página da figura tem pouco texto: bônus para página curta.
    const s = title + legend * 2 + (t.length < 600 ? 4 : 0);
    if (s > best) {
      best = s;
      figurePage = i + 1;
      legendPage = next > here ? i + 2 : i + 1;
    }
  });
  const fluidPages = texts
    .map((t, i) => ({ page: i + 1, s: isIndex(t) ? 0 : weighted(t, FLUID_TERMS) }))
    .filter((p) => p.s >= 6)
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map((p) => p.page);
  return { figurePage, legendPage, fluidPages };
}

// ---------------------------------------------------------------------------
// Pontos do cofre
// ---------------------------------------------------------------------------

/**
 * Altura típica do ponto de acesso de cada item (a figura do manual é vista
 * de cima e não diz a altura). Só muda o desenho 3D.
 */
export const DEFAULT_ITEM_HEIGHT: Record<BayItem, BayPoint["height"]> = {
  washer: "mid",
  coolant: "mid",
  oil_dipstick: "high",
  oil_cap: "high",
  brake: "high",
  air_filter: "high",
  battery: "mid",
  battery_remote_terminal: "mid",
  fuse_box: "mid",
};

export type LocatedItem = { item: string; xPct: number; yPct: number; figureRef?: number | null };

const BAY_ITEM_CODES = new Set<string>(BAY_ITEMS.map((b) => b.item));

/** Saída da IA de visão → pontos válidos (item conhecido, dentro da figura, sem repetir). */
export function pointsFromLocatedItems(items: readonly LocatedItem[]): BayPoint[] {
  const seen = new Set<string>();
  const points: BayPoint[] = [];
  for (const it of items) {
    if (!BAY_ITEM_CODES.has(it.item) || seen.has(it.item)) continue;
    if (![it.xPct, it.yPct].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) continue;
    seen.add(it.item);
    const item = it.item as BayItem;
    points.push(
      pointFromFigureClick(item, it.xPct, it.yPct, it.figureRef ?? 0, DEFAULT_ITEM_HEIGHT[item]),
    );
  }
  return points;
}

// ---------------------------------------------------------------------------
// Fluidos
// ---------------------------------------------------------------------------

export type ExtractedFluid = {
  fluidType: string;
  specification: string | null;
  viscosity?: string | null;
  volumeMl?: number | null;
  volumeWithFilterMl?: number | null;
  volumeWithAcMl?: number | null;
  intervalKm?: number | null;
  intervalMonths?: number | null;
  checkIntervalKm?: number | null;
  warnings?: string | null;
  pages?: string | null;
};

const TRACKED = new Set<string>(TRACKED_FLUIDS.map((f) => f.code));

const positiveInt = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : null;

const text = (s: unknown, max = 300) =>
  typeof s === "string" && s.trim() ? s.trim().slice(0, max) : null;

/** Saída da IA → fluidos do arquivo de curadoria (só os acompanhados, com especificação). */
export function fluidsFromExtraction(items: readonly ExtractedFluid[]): CurationFluid[] {
  const out: CurationFluid[] = [];
  for (const f of items) {
    if (!TRACKED.has(f.fluidType) || out.some((o) => o.fluidType === f.fluidType)) continue;
    const specification = text(f.specification, 200);
    if (!specification) continue;
    out.push({
      fluidType: f.fluidType as TrackedFluidCode,
      specification,
      viscosity: text(f.viscosity, 40),
      volumeMl: positiveInt(f.volumeMl),
      volumeWithFilterMl: positiveInt(f.volumeWithFilterMl),
      volumeWithAcMl: positiveInt(f.volumeWithAcMl),
      intervalKm: positiveInt(f.intervalKm),
      intervalMonths: positiveInt(f.intervalMonths),
      checkIntervalKm: positiveInt(f.checkIntervalKm),
      warnings: text(f.warnings, 500),
      pages: text(f.pages, 60) ?? "",
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Arquivo de curadoria
// ---------------------------------------------------------------------------

export type AutoCurationInput = {
  car: AutoCurationCar;
  manual: { title: string; url: string };
  pages: ManualPages;
  fluids: CurationFluid[];
  points: BayPoint[];
  cylinders: number | null;
  today: string;
};

export function buildAutoCuration(input: AutoCurationInput): CurationFile {
  const { car } = input;
  const c = emptyCuration();
  const code = autoCode(car);
  const name = carName(car);
  c.layout = {
    code,
    title: `Cofre do ${name}`,
    figurePage: input.pages.figurePage,
    legendPage: input.pages.legendPage,
  };
  c.source = {
    // Nome único por carro: upsertEngineCatalog reaproveita fonte pelo nome.
    name: `manual do proprietário ${car.make} ${car.model} ${car.year}`,
    reference: input.manual.url,
    verifiedAt: input.today,
  };
  c.secondSource = "";
  c.engine = {
    code,
    displacement: car.engineDisplacement,
    fuelType: car.fuel,
    cylinders: input.cylinders && input.cylinders > 0 && input.cylinders <= 16 ? input.cylinders : null,
    // Só "turbo" quando a versão diz: o vínculo (matchEngine) exige a marca
    // de turbo na versão para motor turbo. Sem marca, não filtra.
    aspiration: car.turbo ? "turbo" : null,
    notes: `Curadoria automática a partir de "${input.manual.title}".`,
  };
  c.trims = [
    {
      make: car.make,
      model: car.model,
      yearFrom: car.year,
      yearTo: car.year,
      hint: car.versions.join(", "),
    },
  ];
  c.points = input.points;
  c.fluids = input.fluids;
  return c;
}

/**
 * Mínimo para publicar sozinho (decisão: publicar direto). O que faltar
 * fica "sem dado" na tela; a validação completa (validateCuration) segue
 * valendo para a curadoria feita à mão.
 */
export function validateAutoCuration(c: CurationFile): string[] {
  const errors: string[] = [];
  const SLUG = /^[a-z0-9]+(-[a-z0-9.]+)*$/;
  if (!SLUG.test(c.layout.code)) errors.push("código do layout inválido");
  if (!SLUG.test(c.engine.code)) errors.push("código do motor inválido");
  if (!/^\d\.\d$/.test(c.engine.displacement)) errors.push("cilindrada inválida");
  if (!c.source.name.trim()) errors.push("sem fonte");
  if (c.trims.length === 0) errors.push("sem modelo/ano");
  if (!c.fluids.some((f) => f.specification.trim())) errors.push("nenhum fluido extraído");
  for (const p of c.points) {
    if (!(p.x >= 0 && p.x <= 1 && p.depth >= 0 && p.depth <= 1)) {
      errors.push(`ponto fora do cofre: ${p.label}`);
    }
  }
  return errors;
}
