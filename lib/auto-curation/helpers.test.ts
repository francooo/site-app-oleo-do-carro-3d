import { describe, expect, it } from "vitest";

import { parseJsonLoose, toFigureCoordinates } from "./ai";
import { assertPublicHttpsUrl, isPrivateIp } from "./safe-fetch";

describe("isPrivateIp", () => {
  it.each(["10.0.0.1", "127.0.0.1", "192.168.1.1", "172.16.5.4", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"])(
    "%s é interno",
    (ip) => expect(isPrivateIp(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "172.32.0.1", "2001:4860:4860::8888"])("%s é público", (ip) =>
    expect(isPrivateIp(ip)).toBe(false),
  );
});

describe("assertPublicHttpsUrl", () => {
  it("recusa http, localhost, IP interno e credenciais", async () => {
    await expect(assertPublicHttpsUrl("http://example.com/a.pdf")).rejects.toThrow("só HTTPS");
    await expect(assertPublicHttpsUrl("https://localhost/a.pdf")).rejects.toThrow();
    await expect(assertPublicHttpsUrl("https://169.254.169.254/latest")).rejects.toThrow();
    await expect(assertPublicHttpsUrl("https://u:p@example.com/")).rejects.toThrow();
  });
});

describe("parseJsonLoose", () => {
  it("lê JSON puro, com cerca de código e com texto em volta", () => {
    expect(parseJsonLoose('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonLoose('Aqui:\n```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseJsonLoose('Resultado {"a":3} fim')).toEqual({ a: 3 });
    expect(parseJsonLoose("sem json")).toBeNull();
  });
});

describe("toFigureCoordinates", () => {
  it("converte % da página em % da figura", () => {
    const [p] = toFigureCoordinates([{ item: "battery", xPct: 60, yPct: 40 }], {
      x0: 20,
      y0: 20,
      x1: 100,
      y1: 60,
    });
    expect(p.xPct).toBeCloseTo(50);
    expect(p.yPct).toBeCloseTo(50);
  });
  it("ignora retângulo implausível", () => {
    const items = [{ item: "battery", xPct: 60, yPct: 40 }];
    expect(toFigureCoordinates(items, { x0: 0, y0: 0, x1: 5, y1: 5 })).toEqual(items);
  });
});
