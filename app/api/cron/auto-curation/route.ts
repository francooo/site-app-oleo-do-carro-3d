import { timingSafeEqual } from "node:crypto";

import { runPendingJobs } from "@/lib/auto-curation/run-job";

// Worker da curadoria automática. Chamado pelo GitHub Actions a cada 15 min
// (.github/workflows/auto-curation.yml) com Authorization: Bearer CRON_SECRET.
// Pega os jobs prontos (fila + reprocessamento com espera) e publica.

// Busca do manual + PDF + 2-3 chamadas de IA por carro.
export const maxDuration = 300;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const max = Math.min(Math.max(Number(new URL(request.url).searchParams.get("max") ?? 2), 1), 5);
  const result = await runPendingJobs({ max });
  return Response.json(result);
}
