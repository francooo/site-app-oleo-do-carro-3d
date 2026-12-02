/**
 * Smoke test do site publicado, do ponto de vista do app mobile: confere as
 * rotas que o app usa sem login (não cria conta nem dado nenhum).
 *
 *   pnpm smoke                                  # produção
 *   pnpm smoke https://outra-url.vercel.app     # outro deploy
 *
 * Sai com código 1 se alguma verificação falhar (o CI usa isso após o deploy).
 */
const BASE = (
  process.argv[2] ??
  process.env.SMOKE_URL ??
  "https://fluidofacil.vercel.app"
).replace(/\/$/, "");

type Check = { name: string; run: () => Promise<string | null> };

async function call(path: string, init?: RequestInit) {
  return fetch(`${BASE}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
}

async function expectJsonError(res: Response, status: number, code: string) {
  if (res.status !== status) return `esperava ${status}, veio ${res.status}`;
  const body = (await res.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error === code
    ? null
    : `esperava erro "${code}", veio ${JSON.stringify(body)}`;
}

const checks: Check[] = [
  {
    name: "GET / responde",
    run: async () => {
      const res = await call("/");
      return res.status < 400 ? null : `status ${res.status}`;
    },
  },
  {
    // O botão "Entrar" do app abre esta URL. Sem sessão, deve ir para o login.
    name: "GET /mobile/entrar leva ao login do site",
    run: async () => {
      const res = await call("/mobile/entrar");
      if (res.status === 404)
        return "404 — rota fora do deploy (veja .vercelignore)";
      if (res.status < 300 || res.status >= 400)
        return `esperava redirecionamento, veio ${res.status}`;
      const to = decodeURIComponent(res.headers.get("location") ?? "");
      return to.includes("/login?next=/mobile/entrar")
        ? null
        : `redirecionou para ${to}`;
    },
  },
  {
    // Botão "Entrar com Google" do app: vai direto ao Google.
    name: "GET /mobile/entrar?via=google leva ao Google",
    run: async () => {
      const res = await call("/mobile/entrar?via=google");
      const to = res.headers.get("location") ?? "";
      return to.startsWith("https://accounts.google.com/")
        ? null
        : `veio ${res.status} → ${to.slice(0, 120)}`;
    },
  },
  {
    // Botão "Cadastrar" do app: cadastro do site, voltando para o app.
    name: "GET /mobile/entrar?via=cadastro leva ao cadastro",
    run: async () => {
      const res = await call("/mobile/entrar?via=cadastro");
      const to = decodeURIComponent(res.headers.get("location") ?? "");
      return to.includes("/signup?next=/mobile/entrar")
        ? null
        : `veio ${res.status} → ${to}`;
    },
  },
  {
    name: "POST /api/v1/auth/login recusa senha errada",
    run: async () =>
      expectJsonError(
        await call("/api/v1/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "smoke-nao-existe@example.invalid",
            password: "x",
          }),
        }),
        401,
        "invalid_credentials",
      ),
  },
  {
    name: "GET /login?next=/mobile/entrar abre",
    run: async () => {
      const res = await call("/login?next=/mobile/entrar");
      // O campo "next" é preenchido no navegador (useSearchParams), não no HTML.
      return res.status === 200 ? null : `status ${res.status}`;
    },
  },
  {
    name: "POST /api/v1/auth/exchange recusa código inválido",
    run: async () =>
      expectJsonError(
        await call("/api/v1/auth/exchange", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: "smoke-invalido" }),
        }),
        400,
        "invalid_code",
      ),
  },
  ...[
    "/api/v1/me",
    "/api/v1/vehicles",
    "/api/v1/home",
    "/api/v1/vehicle-form",
  ].map((path) => ({
    name: `GET ${path} sem token → 401`,
    run: async () => expectJsonError(await call(path), 401, "unauthorized"),
  })),
  {
    name: "POST /api/v1/plate-lookup sem token → 401",
    run: async () =>
      expectJsonError(
        await call("/api/v1/plate-lookup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ plate: "TST0001" }),
        }),
        401,
        "unauthorized",
      ),
  },
];

async function main() {
  console.log(`Smoke test em ${BASE}\n`);
  let failed = 0;
  for (const check of checks) {
    let problem: string | null;
    try {
      problem = await check.run();
    } catch (e) {
      problem = e instanceof Error ? e.message : String(e);
    }
    if (problem) failed++;
    console.log(
      `${problem ? "✗" : "✓"} ${check.name}${problem ? ` — ${problem}` : ""}`,
    );
  }
  console.log(`\n${checks.length - failed}/${checks.length} ok`);
  process.exit(failed ? 1 : 0);
}

main();
