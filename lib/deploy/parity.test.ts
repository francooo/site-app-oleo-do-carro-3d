/**
 * Paridade web ↔ app mobile (docs/MOBILE-PARIDADE.md). Cada página logada do
 * site precisa de uma tela no app, e a tabela do documento precisa apontar
 * para arquivos que existem. Página nova só na web quebra o CI.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const WEB = join(ROOT, "app", "(app)");
const MOBILE = join(ROOT, "mobile", "src", "app");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const webPages = walk(WEB)
  .filter((f) => f.endsWith(`${sep}page.tsx`))
  .map((f) => relative(WEB, f).split(sep).slice(0, -1).join("/"));

const doc = readFileSync(join(ROOT, "docs", "MOBILE-PARIDADE.md"), "utf8");
const table = doc.slice(
  doc.indexOf("<!-- paridade:inicio -->"),
  doc.indexOf("<!-- paridade:fim -->"),
);
// Colunas alinhadas pelo Prettier: espaços variáveis entre as células.
const rows = [...table.matchAll(/^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|/gm)].map(
  (m) => ({
    web: m[1],
    mobile: m[2],
  }),
);

describe("paridade web ↔ app", () => {
  it("lê a tabela do documento", () => {
    expect(rows.length).toBeGreaterThanOrEqual(10);
  });

  it.each(webPages)("a página web %s tem tela no app", (page) => {
    const row = rows.find((r) => r.web === page);
    expect(row, `docs/MOBILE-PARIDADE.md não lista "${page}"`).toBeDefined();
  });

  it.each(rows.map((r) => [r.web, r] as const))(
    "%s: os dois arquivos existem",
    (_, row) => {
      expect(
        existsSync(join(WEB, ...row.web.split("/"), "page.tsx")),
        `web: ${row.web}`,
      ).toBe(true);
      expect(
        existsSync(join(MOBILE, ...row.mobile.split("/"))),
        `app: ${row.mobile}`,
      ).toBe(true);
    },
  );
});
