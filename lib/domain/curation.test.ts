import { describe, expect, it } from "vitest";

import { CURATIONS } from "@/content/curadoria";

import {
  baseModel,
  curationFromQueue,
  emptyCuration,
  pointFromFigureClick,
  validateCuration,
} from "./curation";

describe("arquivos de curadoria", () => {
  it.each(CURATIONS.map((c) => [c.layout.code, c] as const))("%s é válido", (_code, c) => {
    expect(validateCuration(c)).toEqual([]);
  });

  it("códigos de layout e de motor não se repetem", () => {
    const layouts = CURATIONS.map((c) => c.layout.code);
    expect(new Set(layouts).size).toBe(layouts.length);
  });
});

describe("validateCuration", () => {
  it("uma curadoria vazia aponta o que falta, em português", () => {
    const errors = validateCuration(emptyCuration());
    expect(errors).toContain("Informe a página da figura do cofre no manual.");
    expect(errors).toContain("Marque na figura o ponto de verificação de: Óleo do motor.");
    expect(errors).toContain("Preencha a especificação de: Fluido de freio.");
  });

  it("recusa anos invertidos e item marcado duas vezes", () => {
    const c = structuredClone(CURATIONS[0]!);
    c.trims[0]!.yearTo = c.trims[0]!.yearFrom - 1;
    c.points.push({ ...c.points[0]! });
    const errors = validateCuration(c);
    expect(errors.some((e) => e.startsWith("Anos inválidos"))).toBe(true);
    expect(errors).toContain("Há um item marcado duas vezes na figura.");
  });

  it("recusa capacidade negativa ou quebrada", () => {
    const c = structuredClone(CURATIONS[0]!);
    c.fluids[0]!.volumeWithFilterMl = 37.5;
    expect(validateCuration(c).some((e) => e.includes("volumeWithFilterMl"))).toBe(true);
  });
});

describe("pointFromFigureClick", () => {
  it("topo da figura = painel (depth 1); base = para-choque (depth 0)", () => {
    expect(pointFromFigureClick("brake", 65, 10, 5)).toMatchObject({ x: 0.65, depth: 0.9 });
    expect(pointFromFigureClick("washer", 0, 100, 1)).toMatchObject({ x: 0, depth: 0 });
  });

  it("limita cliques fora da imagem e usa o nome do item", () => {
    const p = pointFromFigureClick("battery", 120, -5, 7);
    expect(p).toMatchObject({ x: 1, depth: 1, label: "Bateria", figureRef: 7, height: "mid" });
  });
});

describe("curationFromQueue", () => {
  const cruze = {
    make: "Chevrolet",
    model: "Cruze",
    engineDisplacement: "1.4",
    fuel: "flex",
    yearFrom: 2018,
    yearTo: 2018,
    versions: ["Ltz Hb At"],
  };

  it("preenche só o que o cadastro diz", () => {
    const c = curationFromQueue(cruze);
    expect(c.layout).toMatchObject({
      code: "chevrolet-cruze-1.4",
      title: "Cofre do Chevrolet Cruze 1.4",
    });
    expect(c.engine).toMatchObject({
      code: "chevrolet-1.4-flex",
      displacement: "1.4",
      fuelType: "flex",
      aspiration: null,
    });
    expect(c.trims).toEqual([
      {
        make: "Chevrolet",
        model: "Cruze",
        yearFrom: 2018,
        yearTo: 2018,
        hint: "Ltz Hb At",
      },
    ]);
    // Nada técnico inventado: fluidos e pontos vazios, fonte em branco.
    expect(c.points).toEqual([]);
    expect(
      c.fluids.every((f) => f.specification === "" && f.volumeMl == null),
    ).toBe(true);
    expect(c.source.name).toBe("");
  });

  it("sugere turbo só quando a versão cadastrada diz", () => {
    const c = curationFromQueue({
      ...cruze,
      model: "Onix",
      engineDisplacement: "1.0",
      versions: ["LTZ 1.0 Turbo"],
    });
    expect(c.engine.aspiration).toBe("turbo");
    expect(c.layout.code).toBe("chevrolet-onix-1.0-turbo");
  });

  it("os códigos sugeridos passam na validação de formato", () => {
    const errors = validateCuration(curationFromQueue(cruze));
    expect(errors.some((e) => e.startsWith("Código"))).toBe(false);
  });
});

describe("baseModel", () => {
  it.each([
    ["Cruze Ltz Hb At", "Cruze"],
    ["Onix Plus Ltz", "Onix Plus"],
    ["Uno Mille Economy", "Uno Mille"],
    ["Gol", "Gol"],
    ["HB20 1.0 Sense", "HB20"],
    ["Ltz", "Ltz"],
  ])("%s → %s", (model, expected) => {
    expect(baseModel(model)).toBe(expected);
  });

  it("o Cruze da fila vira curadoria do Cruze 1.4 Turbo", () => {
    const c = curationFromQueue({
      make: "Chevrolet",
      model: "Cruze Ltz Hb At",
      engineDisplacement: "1.4",
      fuel: "flex",
      yearFrom: 2018,
      yearTo: 2018,
      versions: ["CRUZE LTZ 1.4 16V Turbo Flex 4p Aut."],
    });
    expect(c.trims[0]).toMatchObject({ make: "Chevrolet", model: "Cruze" });
    expect(c.layout).toMatchObject({
      code: "chevrolet-cruze-1.4-turbo",
      title: "Cofre do Chevrolet Cruze 1.4 Turbo",
    });
    expect(c.engine.aspiration).toBe("turbo");
  });
});
