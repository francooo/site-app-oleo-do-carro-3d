import { describe, expect, it, vi } from "vitest";

// O serviço importa o banco; aqui só a validação pura é testada.
vi.mock("@/lib/db/client", () => ({ db: {} }));

const { parseVehicleForm } = await import("./vehicle-service");

const base = { make: "Fiat", model: "Uno", year: "2016" };
const from = (o: Record<string, unknown>) => (key: string) => o[key];

describe("parseVehicleForm (mesma regra na web e no app)", () => {
  it("aceita o formulário do site (texto)", () => {
    const r = parseVehicleForm(
      from({ ...base, engineDisplacement: "1.0", fuel: "flex" }),
    );
    expect(r.ok && r.data).toMatchObject({
      make: "Fiat",
      year: 2016,
      engineDisplacement: "1.0",
    });
  });

  it("aceita ano e km como número (JSON do app)", () => {
    const r = parseVehicleForm(from({ ...base, year: 2016, currentKm: 45000 }));
    expect(r.ok && r.data).toMatchObject({ year: 2016, currentKm: 45000 });
  });

  it("recusa placa fora do padrão", () => {
    const r = parseVehicleForm(from({ ...base, plate: "12345" }));
    expect(r).toEqual({
      ok: false,
      error: expect.stringContaining("Placa inválida"),
    });
  });

  it("exige marca e modelo", () => {
    expect(parseVehicleForm(from({ year: "2016" })).ok).toBe(false);
  });

  it("ar-condicionado: sim, não ou não sei", () => {
    const ac = (v: string) => {
      const r = parseVehicleForm(from({ ...base, hasAirConditioning: v }));
      return r.ok ? r.data.hasAirConditioning : "erro";
    };
    expect([ac("sim"), ac("nao"), ac("")]).toEqual([true, false, null]);
  });
});
