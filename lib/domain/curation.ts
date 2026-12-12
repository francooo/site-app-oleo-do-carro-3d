// Arquivo de curadoria: TUDO que um carro precisa para ganhar ficha e mapa,
// num formato só (content/curadoria/<layout>.json). Gerado pela ferramenta
// /curadoria, revisado por uma pessoa no diff e publicado com
// `pnpm db:seed && pnpm db:relink`. Só dados e regras puras — sem banco.

import {
  BAY_ITEM_FLUID,
  type BayItem,
  type BayPoint,
  type BayPositionSheet,
} from "./bay-positions";
import { TRACKED_FLUIDS, type TrackedFluidCode } from "./fluids";

export const BAY_ITEMS: readonly { item: BayItem; label: string }[] = [
  { item: "washer", label: "Reservatório do lavador" },
  { item: "coolant", label: "Reservatório de expansão (arrefecimento)" },
  { item: "oil_dipstick", label: "Vareta do óleo" },
  { item: "oil_cap", label: "Tampa de abastecimento do óleo" },
  { item: "brake", label: "Reservatório do fluido de freio" },
  { item: "air_filter", label: "Filtro de ar" },
  { item: "battery", label: "Bateria" },
  { item: "battery_remote_terminal", label: "Terminal positivo remoto" },
  { item: "fuse_box", label: "Caixa de fusíveis" },
];

export type CurationFluid = {
  fluidType: TrackedFluidCode;
  specification: string;
  viscosity: string | null;
  volumeMl: number | null;
  volumeWithFilterMl: number | null;
  volumeWithAcMl: number | null;
  intervalKm: number | null;
  intervalMonths: number | null;
  checkIntervalKm: number | null;
  warnings: string | null;
  /** Páginas da fonte de onde saiu cada valor (rastreabilidade). */
  pages: string;
};

export type CurationFile = {
  version: 1;
  layout: { code: string; title: string; figurePage: number; legendPage: number };
  source: { name: string; reference: string | null; verifiedAt: string };
  /** Segunda fonte independente que confirma os valores principais. */
  secondSource: string;
  engine: {
    code: string;
    displacement: string;
    fuelType: "flex" | "gasoline" | "ethanol" | "diesel";
    cylinders: number | null;
    aspiration: "naturally_aspirated" | "turbo" | null;
    notes: string;
  };
  trims: { make: string; model: string; yearFrom: number; yearTo: number; hint: string }[];
  points: BayPoint[];
  fluids: CurationFluid[];
};

const SLUG = /^[a-z0-9]+(-[a-z0-9.]+)*$/;
const TRACKED = TRACKED_FLUIDS.map((f) => f.code);

/** Lista de problemas em português; vazia = pode salvar. */
export function validateCuration(c: CurationFile): string[] {
  const errors: string[] = [];
  const req = (ok: unknown, msg: string) => {
    if (!ok) errors.push(msg);
  };

  req(SLUG.test(c.layout.code), "Código do layout: use letras minúsculas, números e hífens.");
  req(c.layout.title.trim(), "Dê um título ao cofre (ex.: Cofre do Chevrolet Onix 1.0 Turbo).");
  req(c.layout.figurePage > 0, "Informe a página da figura do cofre no manual.");
  req(c.source.name.trim(), "Informe o nome da fonte (manual do proprietário).");
  req(c.secondSource.trim(), "Informe a segunda fonte que confirma os valores principais.");
  req(
    SLUG.test(c.engine.code),
    "Código do motor: use letras minúsculas, números, pontos e hífens.",
  );
  req(/^\d\.\d$/.test(c.engine.displacement), "Cilindrada no formato 1.0, 1.6…");

  req(c.trims.length > 0, "Informe ao menos um modelo e faixa de anos.");
  for (const t of c.trims) {
    req(t.make.trim() && t.model.trim(), "Cada modelo precisa de marca e modelo.");
    req(
      t.yearFrom >= 1990 && t.yearTo >= t.yearFrom && t.yearTo <= 2100,
      `Anos inválidos em ${t.make} ${t.model}.`,
    );
  }

  const items = c.points.map((p) => p.item);
  req(new Set(items).size === items.length, "Há um item marcado duas vezes na figura.");
  for (const p of c.points) {
    req(p.x >= 0 && p.x <= 1 && p.depth >= 0 && p.depth <= 1, `Posição fora do cofre: ${p.label}.`);
  }
  for (const code of TRACKED) {
    const has = c.points.some((p) => BAY_ITEM_FLUID[p.item] === code);
    const label = TRACKED_FLUIDS.find((f) => f.code === code)!.label;
    req(has, `Marque na figura o ponto de verificação de: ${label}.`);
    const fluid = c.fluids.find((f) => f.fluidType === code);
    req(fluid?.specification.trim(), `Preencha a especificação de: ${label}.`);
    req(fluid?.pages.trim(), `Informe as páginas da fonte de: ${label}.`);
  }
  for (const f of c.fluids) {
    for (const [k, v] of Object.entries(f)) {
      if (typeof v === "number")
        req(v > 0 && Number.isInteger(v), `Valor inválido em ${f.fluidType}.${k}.`);
    }
  }
  return errors;
}

/** A ficha de posições que o modelo de cofre (bay-model.ts) desenha. */
export function sheetFromCuration(c: CurationFile): BayPositionSheet {
  return {
    layoutCode: c.layout.code,
    title: c.layout.title,
    source: {
      name: c.source.name,
      figurePage: c.layout.figurePage,
      legendPage: c.layout.legendPage,
    },
    points: c.points,
  };
}

/** Clique na figura (% da imagem) → ponto da ficha. Topo da figura = painel. */
export function pointFromFigureClick(
  item: BayItem,
  xPct: number,
  yPct: number,
  figureRef: number,
  height: BayPoint["height"] = "mid",
): BayPoint {
  const round = (n: number) => Math.round(Math.min(Math.max(n, 0), 1) * 100) / 100;
  return {
    item,
    label: BAY_ITEMS.find((b) => b.item === item)?.label ?? item,
    x: round(xPct / 100),
    depth: round(1 - yPct / 100),
    height,
    figureRef,
  };
}

export function emptyCuration(): CurationFile {
  return {
    version: 1,
    layout: { code: "", title: "", figurePage: 0, legendPage: 0 },
    source: { name: "", reference: null, verifiedAt: new Date().toISOString().slice(0, 10) },
    secondSource: "",
    engine: {
      code: "",
      displacement: "1.0",
      fuelType: "flex",
      cylinders: null,
      aspiration: null,
      notes: "",
    },
    trims: [{ make: "", model: "", yearFrom: 2020, yearTo: 2020, hint: "" }],
    points: [],
    fluids: TRACKED.map((fluidType) => ({
      fluidType,
      specification: "",
      viscosity: null,
      volumeMl: null,
      volumeWithFilterMl: null,
      volumeWithAcMl: null,
      intervalKm: null,
      intervalMonths: null,
      checkIntervalKm: null,
      warnings: null,
      pages: "",
    })),
  };
}

/** Carro da fila de curadoria (agregado de lib/db/queries/curation-queue.ts). */
export type QueuedCar = {
  make: string;
  model: string;
  engineDisplacement: string | null;
  fuel: string | null;
  yearFrom: number;
  yearTo: number;
  versions: string[];
};

const CURATION_FUELS = ["flex", "gasoline", "ethanol", "diesel"] as const;
const TURBO_HINT = /\b(tb|turbo|tsi|tgdi|t-?gdi|t200|t270|tfsi|ecoboost)\b/i;

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Palavras de acabamento/câmbio/carroceria que às vezes vêm grudadas no
// modelo do cadastro ("Cruze Ltz Hb At"). Lista curta e conservadora: o
// resultado é só sugestão, o curador confere.
const TRIM_WORDS = new Set([
  "l", "lt", "ltz", "ls", "lx", "lxs", "ex", "exl", "exr", "premier", "activ", "midnight",
  "hb", "hatch", "sedan", "sd", "at", "aut", "mt", "mec", "cvt", "flex", "turbo", "tb",
  "sport", "sense", "comfort", "highline", "comfortline", "trendline", "attractive",
  "drive", "joy", "vivace", "economy", "essence", "sx", "gl", "gls", "glx", "xei", "xli",
  "gli", "se", "limited", "titanium", "freestyle", "touring", "rs", "gt", "gts",
]);

/**
 * Modelo sem o acabamento que veio junto no cadastro: "Cruze Ltz Hb At" →
 * "Cruze"; "Onix Plus Ltz" → "Onix Plus". Para na primeira palavra de
 * acabamento ou com número (1.4, 16V). Nunca devolve vazio. O vínculo
 * depois aceita "Cruze LTZ" para o modelo curado "Cruze".
 */
export function baseModel(model: string) {
  const parts = model.trim().split(/\s+/);
  const cut = parts.findIndex(
    (w, i) => i > 0 && (TRIM_WORDS.has(w.toLowerCase()) || /\d/.test(w)),
  );
  return (cut === -1 ? parts : parts.slice(0, cut)).join(" ");
}

/**
 * "Começar curadoria" a partir da fila: preenche só o que o cadastro já diz
 * (marca, modelo, anos, cilindrada, combustível e um código sugerido). Tudo
 * que é técnico — aspiração, fluidos, páginas, pontos — fica vazio para o
 * curador tirar do manual (nunca inventar valor).
 */
export function curationFromQueue(queued: QueuedCar): CurationFile {
  const car = { ...queued, model: baseModel(queued.model) };
  const c = emptyCuration();
  const displacement = car.engineDisplacement ?? "";
  const fuel = (CURATION_FUELS as readonly string[]).includes(car.fuel ?? "")
    ? (car.fuel as CurationFile["engine"]["fuelType"])
    : "flex";
  // Só sugere turbo quando a versão cadastrada diz; o curador confirma no manual.
  const turbo = car.versions.some((v) => TURBO_HINT.test(v));
  const name =
    `${car.make} ${car.model} ${displacement}${turbo ? " Turbo" : ""}`.trim();

  c.layout.code = slug(
    `${car.make}-${car.model}-${displacement}${turbo ? "-turbo" : ""}`,
  );
  c.layout.title = `Cofre do ${name}`;
  c.engine.code = slug(
    `${car.make}-${displacement}${turbo ? "-turbo" : ""}-${fuel}`,
  );
  c.engine.displacement = displacement;
  c.engine.fuelType = fuel;
  c.engine.aspiration = turbo ? "turbo" : null;
  c.trims = [
    {
      make: car.make,
      model: car.model,
      yearFrom: car.yearFrom,
      yearTo: car.yearTo,
      hint: car.versions.join(", "),
    },
  ];
  return c;
}
