import { describe, expect, it } from "vitest";

import {
  autoCode,
  buildAutoCuration,
  carFromVehicle,
  classifyManualPages,
  dedupeKey,
  fluidsFromExtraction,
  pointsFromLocatedItems,
  validateAutoCuration,
} from "./auto-curation";
import { matchEngine } from "./engine-match";

const cruze = {
  make: "CHEVROLET",
  model: "Cruze Ltz Hb At",
  year: 2018,
  version: "LTZ HB AT",
  engineDisplacement: "1.4",
  fuel: "flex",
};

describe("carFromVehicle", () => {
  it("normaliza marca e tira o acabamento do modelo", () => {
    const r = carFromVehicle(cruze);
    expect(r).toEqual({
      ok: true,
      car: {
        make: "Chevrolet",
        model: "Cruze",
        year: 2018,
        engineDisplacement: "1.4",
        fuel: "flex",
        turbo: false,
        versions: ["LTZ HB AT"],
      },
    });
  });

  it("marca turbo só quando a versão diz", () => {
    const r = carFromVehicle({ ...cruze, version: "1.0 12V TB Flex" });
    expect(r.ok && r.car.turbo).toBe(true);
  });

  it("recusa sem cilindrada ou com combustível fora do escopo", () => {
    expect(carFromVehicle({ ...cruze, engineDisplacement: null }).ok).toBe(false);
    expect(carFromVehicle({ ...cruze, fuel: "electric" }).ok).toBe(false);
  });
});

describe("códigos", () => {
  it("dedupe e código incluem modelo, ano e motor", () => {
    const r = carFromVehicle(cruze);
    if (!r.ok) throw new Error();
    expect(dedupeKey(r.car)).toBe("chevrolet|cruze|2018|1.4|flex|na");
    expect(autoCode(r.car)).toBe("chevrolet-cruze-2018-1.4-flex");
  });
});

describe("classifyManualPages", () => {
  it("acha a figura do cofre, a legenda e as páginas de fluidos", () => {
    const pages = [
      "Índice geral",
      "Compartimento do motor. Abra o capô.",
      "Vista do compartimento do motor 1. Reservatório do lavador 2. Reservatório de expansão 3. Vareta do óleo 4. Bateria",
      "Freios ABS",
      "Capacidades: óleo do motor 3,5 litros com filtro. Lubrificantes recomendados SAE 5W-30. Fluido de freio DOT 4. Aditivo para o líquido de arrefecimento",
      "Plano de manutenção — revisões programadas a cada 10.000 km, óleo do motor",
    ];
    const r = classifyManualPages(pages);
    expect(r.figurePage).toBe(3);
    expect(r.legendPage).toBe(3);
    expect(r.fluidPages).toContain(5);
    expect(r.fluidPages).not.toContain(1);
  });

  it("sem figura devolve 0", () => {
    expect(classifyManualPages(["nada aqui"]).figurePage).toBe(0);
  });
});

describe("pointsFromLocatedItems", () => {
  it("converte % da figura em x/depth, ignora item desconhecido, repetido e fora da figura", () => {
    const points = pointsFromLocatedItems([
      { item: "battery", xPct: 80, yPct: 30, figureRef: 4 },
      { item: "battery", xPct: 10, yPct: 10 },
      { item: "turbina", xPct: 50, yPct: 50 },
      { item: "washer", xPct: 120, yPct: 50 },
      { item: "oil_dipstick", xPct: 50, yPct: 50 },
    ]);
    expect(points.map((p) => p.item)).toEqual(["battery", "oil_dipstick"]);
    expect(points[0]).toMatchObject({ x: 0.8, depth: 0.7, height: "mid", figureRef: 4 });
    expect(points[1].height).toBe("high");
  });
});

describe("fluidsFromExtraction", () => {
  it("só fluidos acompanhados, com especificação, números inteiros positivos", () => {
    const fluids = fluidsFromExtraction([
      { fluidType: "oil", specification: "SAE 5W-30 API SN", volumeWithFilterMl: 3500.4, intervalKm: -1 },
      { fluidType: "oil", specification: "duplicado" },
      { fluidType: "transmission", specification: "ATF" },
      { fluidType: "brake", specification: "  " },
      { fluidType: "brake", specification: "DOT 4", intervalMonths: 24 },
    ]);
    expect(fluids.map((f) => f.fluidType)).toEqual(["oil", "brake"]);
    expect(fluids[0].volumeWithFilterMl).toBe(3500);
    expect(fluids[0].intervalKm).toBeNull();
    expect(fluids[1].intervalMonths).toBe(24);
  });
});

describe("buildAutoCuration", () => {
  const r = carFromVehicle(cruze);
  if (!r.ok) throw new Error();
  const curation = buildAutoCuration({
    car: r.car,
    manual: { title: "Manual Cruze 2018", url: "https://example.com/cruze.pdf" },
    pages: { figurePage: 3, legendPage: 3, fluidPages: [5] },
    fluids: fluidsFromExtraction([{ fluidType: "oil", specification: "SAE 5W-30" }]),
    points: [],
    cylinders: 4,
    today: "2026-12-13",
  });

  it("é publicável com o mínimo", () => {
    expect(validateAutoCuration(curation)).toEqual([]);
    expect(curation.source.reference).toBe("https://example.com/cruze.pdf");
    expect(curation.engine.aspiration).toBeNull();
  });

  it("sem fluido não publica", () => {
    expect(validateAutoCuration({ ...curation, fluids: [] })).toContain("nenhum fluido extraído");
  });

  it("o carro que gerou o job vincula ao motor publicado", () => {
    const t = curation.trims[0];
    const result = matchEngine(
      { ...cruze, fuel: "flex" },
      [
        {
          make: t.make,
          model: t.model,
          yearFrom: t.yearFrom,
          yearTo: t.yearTo,
          fuelType: "flex",
          engineId: "e1",
          displacement: curation.engine.displacement,
          aspiration: curation.engine.aspiration,
          isPrimary: false,
        },
      ],
    );
    expect(result).toEqual({ status: "confirmed", engineId: "e1" });
  });
});
