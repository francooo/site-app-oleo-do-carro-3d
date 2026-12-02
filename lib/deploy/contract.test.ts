/**
 * Contrato app mobile ↔ site. O app (mobile/) chama rotas do site; se uma
 * delas some, muda de método ou fica fora do deploy da Vercel, o app quebra
 * só no celular (foi o 404 em /mobile/entrar). Estes testes pegam isso no CI.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/auth/next-path";

const ROOT = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Chamadas do app: método + caminho, com `${…}` virando segmento dinâmico. */
function mobileCalls() {
  const calls: { method: string; path: string; file: string }[] = [];
  for (const file of walk(join(ROOT, "mobile", "src"))) {
    if (!/\.tsx?$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    const rel = relative(ROOT, file);
    for (const m of text.matchAll(
      /"(GET|POST|PUT|PATCH|DELETE)",\s*["`](\/api\/v1\/[^"`]*)["`]/g,
    )) {
      calls.push({ method: m[1], path: m[2], file: rel });
    }
    // Páginas abertas no navegador (login): GET.
    for (const m of text.matchAll(/\$\{API_URL\}(\/[^"`?]*)/g)) {
      calls.push({ method: "GET", path: m[1], file: rel });
    }
  }
  return calls;
}

/**
 * Arquivo do App Router que atende o caminho (route.ts ou page.tsx), ou null.
 * Grupos como "(app)" não entram na URL, então são atravessados.
 */
function routeFileFor(path: string): string | null {
  const resolve = (dir: string, segments: string[]): string | null => {
    const subdirs = readdirSync(dir).filter((n) =>
      statSync(join(dir, n)).isDirectory(),
    );
    if (segments.length === 0) {
      for (const name of ["route.ts", "page.tsx"]) {
        if (existsSync(join(dir, name))) return join(dir, name);
      }
    } else {
      const [segment, ...rest] = segments;
      const matches = segment.includes("${")
        ? subdirs.filter((n) => /^\[[^.\]]+\]$/.test(n))
        : subdirs.filter((n) => n === segment);
      for (const next of matches) {
        const found = resolve(join(dir, next), rest);
        if (found) return found;
      }
    }
    for (const group of subdirs.filter((n) => /^\(.+\)$/.test(n))) {
      const found = resolve(join(dir, group), segments);
      if (found) return found;
    }
    return null;
  };
  const file = resolve(join(ROOT, "app"), path.split("/").filter(Boolean));
  return file ? relative(ROOT, file).split(sep).join("/") : null;
}

const vercelIgnore = read(".vercelignore")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"));

/** Mesma regra do .gitignore: sem "/" no início, casa em qualquer pasta. */
function ignoredByVercel(file: string) {
  return vercelIgnore.some((pattern) => {
    if (pattern.startsWith("/")) {
      const p = pattern.slice(1).replace(/\/$/, "");
      return file === p || file.startsWith(`${p}/`);
    }
    return file.split("/").includes(pattern.replace(/\/$/, ""));
  });
}

describe("contrato app mobile ↔ site", () => {
  const calls = mobileCalls();

  it("encontra as chamadas do app", () => {
    // Se cair para zero, a leitura do código do app quebrou (não o contrato).
    expect(calls.length).toBeGreaterThanOrEqual(8);
    expect(calls.map((c) => c.path)).toContain("/mobile/entrar");
  });

  it.each(calls.map((c) => [`${c.method} ${c.path}`, c] as const))(
    "%s existe no site com esse método",
    (_, call) => {
      const file = routeFileFor(call.path);
      expect(
        file,
        `${call.file} chama ${call.path}, mas não há rota no site`,
      ).not.toBeNull();
      if (file!.endsWith("route.ts")) {
        expect(read(file!)).toMatch(
          new RegExp(`export (async )?function ${call.method}\\b`),
        );
      } else {
        expect(call.method).toBe("GET"); // página: só abre no navegador
      }
    },
  );

  it.each(calls.map((c) => [c.path, c] as const))(
    "%s vai para o deploy da Vercel",
    (_, call) => {
      const file = routeFileFor(call.path);
      expect(ignoredByVercel(file!), `${file} está no .vercelignore`).toBe(
        false,
      );
    },
  );

  it(".vercelignore só tem caminhos ancorados na raiz", () => {
    expect(vercelIgnore.filter((p) => !p.startsWith("/"))).toEqual([]);
  });

  it("nenhuma rota ou página do site fica fora do deploy", () => {
    const appFiles = walk(join(ROOT, "app")).map((f) =>
      relative(ROOT, f).split(sep).join("/"),
    );
    expect(appFiles.filter(ignoredByVercel)).toEqual([]);
  });

  it("o login do site volta para /mobile/entrar", () => {
    expect(safeNextPath("/mobile/entrar")).toBe("/mobile/entrar");
    expect(read("app/mobile/entrar/route.ts")).toContain(
      'const BACK = "/mobile/entrar"',
    );
  });

  it("o link de volta do site (fluidofacil://…) tem tela no app", () => {
    // Sem a tela, o Android abre o link e o app mostra "Unmatched Route".
    const links = [
      ...read("app/mobile/entrar/route.ts").matchAll(/fluidofacil:\/\/(\w+)/g),
    ].map((m) => m[1]);
    expect(links).toContain("auth");
    for (const path of links) {
      expect(
        existsSync(join(ROOT, "mobile", "src", "app", `${path}.tsx`)),
        `falta mobile/src/app/${path}.tsx`,
      ).toBe(true);
    }
    expect(read("mobile/src/lib/auth.tsx")).toContain(
      `"fluidofacil://${links[0]}"`,
    );
  });
});
