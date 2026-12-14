// Orquestra um job da curadoria automática: manual → fluidos → cofre →
// publicação. Cada passo vai para o log do job (rastreabilidade); erro
// devolve o job à fila com espera (failJob).

import {
  type AutoCurationJob,
  appendJobLog,
  claimNextJob,
  completeJob,
  countJobsStartedSince,
  failJob,
  setJobSources,
} from "@/lib/db/queries/auto-curation-jobs";
import { publishCurationCore } from "@/lib/curation/publish-core";
import {
  AUTO_CURATION_ACTOR,
  type AutoCurationCar,
  type AutoCurationFuel,
  buildAutoCuration,
  classifyManualPages,
  fluidsFromExtraction,
  type ManualPages,
  pointsFromLocatedItems,
  validateAutoCuration,
} from "@/lib/domain/auto-curation";
import type { BayPoint } from "@/lib/domain/bay-positions";

import {
  type FluidExtraction,
  locateBayItems,
  type ManualCandidate,
  extractFluidsFromManual,
  researchFluidsOnWeb,
  searchOwnerManual,
} from "./ai";
import { extractPagesText, pagesForPrompt, renderPageJpegBase64 } from "./pdf";
import { fetchPublicPdf, type FetchedPdf } from "./safe-fetch";
import { searchManualPdfs } from "./web-search";

class FinalError extends Error {}

export function carFromJob(job: AutoCurationJob): AutoCurationCar {
  return {
    make: job.make,
    model: job.model,
    year: job.year,
    engineDisplacement: job.engineDisplacement,
    fuel: job.fuel as AutoCurationFuel,
    turbo: job.turbo,
    versions: job.versions ?? [],
  };
}

type ManualRead = {
  candidate: ManualCandidate;
  pdf: FetchedPdf;
  pagesText: string[];
  pages: ManualPages;
  extraction: FluidExtraction;
};

/** Tenta os manuais achados na ordem até um servir para este carro. */
async function readFirstUsableManual(
  jobId: string,
  car: AutoCurationCar,
  candidates: ManualCandidate[],
): Promise<ManualRead | null> {
  for (const candidate of candidates) {
    try {
      const pdf = await fetchPublicPdf(candidate.url);
      const pagesText = await extractPagesText(pdf.bytes);
      const pages = classifyManualPages(pagesText);
      if (pages.fluidPages.length === 0) {
        await appendJobLog(jobId, { step: "manual_descartado", detail: { url: candidate.url, motivo: "sem páginas de fluidos (PDF escaneado?)" } });
        continue;
      }
      const extraction = await extractFluidsFromManual(car, pagesForPrompt(pagesText, pages.fluidPages));
      if (!extraction.matchesCar) {
        await appendJobLog(jobId, { step: "manual_descartado", detail: { url: candidate.url, motivo: "manual de outro carro/motor" } });
        continue;
      }
      if (fluidsFromExtraction(extraction.fluids).length === 0) {
        await appendJobLog(jobId, { step: "manual_descartado", detail: { url: candidate.url, motivo: "nenhum fluido extraído" } });
        continue;
      }
      return { candidate, pdf, pagesText, pages, extraction };
    } catch (error) {
      await appendJobLog(jobId, {
        step: "manual_descartado",
        detail: { url: candidate.url, motivo: error instanceof Error ? error.message : String(error) },
      });
    }
  }
  return null;
}

async function locatePoints(jobId: string, read: ManualRead): Promise<BayPoint[]> {
  if (read.pages.figurePage === 0) {
    await appendJobLog(jobId, { step: "cofre", detail: "figura do cofre não encontrada no manual" });
    return [];
  }
  try {
    const image = await renderPageJpegBase64(read.pdf.bytes, read.pages.figurePage);
    const legend = [read.pagesText[read.pages.figurePage - 1], read.pagesText[read.pages.legendPage - 1]]
      .filter((t, i, all) => t && all.indexOf(t) === i)
      .join("\n");
    const located = await locateBayItems(image, legend);
    const points = pointsFromLocatedItems(located);
    await appendJobLog(jobId, { step: "cofre", detail: { pagina: read.pages.figurePage, itens: points.map((p) => p.item) } });
    return points;
  } catch (error) {
    // Sem mapa ainda dá para publicar os fluidos.
    await appendJobLog(jobId, { step: "cofre", detail: `falhou: ${error instanceof Error ? error.message : error}` });
    return [];
  }
}

/** Roda um job já marcado "running" (claimNextJob). */
export async function processJob(job: AutoCurationJob) {
  const car = carFromJob(job);
  try {
    await appendJobLog(job.id, { step: "inicio", detail: { tentativa: job.attempts } });

    // 1º busca direta (sem IA, não gasta cota); 2º busca pela IA, de reserva.
    let candidates: ManualCandidate[] = await searchManualPdfs(car).catch(() => []);
    await appendJobLog(job.id, { step: "busca_manual", detail: candidates });
    let read = await readFirstUsableManual(job.id, car, candidates);
    if (!read) {
      candidates = await searchOwnerManual(car).catch(async (error) => {
        await appendJobLog(job.id, { step: "busca_manual_ia", detail: `falhou: ${error instanceof Error ? error.message : error}` });
        return [];
      });
      if (candidates.length) {
        await appendJobLog(job.id, { step: "busca_manual_ia", detail: candidates });
        read = await readFirstUsableManual(job.id, car, candidates);
      }
    }
    let manual: ManualCandidate;
    let pages: ManualPages = { figurePage: 0, legendPage: 0, fluidPages: [] };
    let extraction: FluidExtraction;
    let points: BayPoint[] = [];

    if (read) {
      manual = read.candidate;
      pages = read.pages;
      extraction = read.extraction;
      await setJobSources(job.id, {
        kind: "pdf",
        url: read.pdf.url,
        title: manual.title,
        sha256: read.pdf.sha256,
        pages,
      });
      points = await locatePoints(job.id, read);
    } else {
      // Sem PDF utilizável: só os fluidos, pela busca na web (sem mapa).
      const web = await researchFluidsOnWeb(car).catch(() => null);
      if (!web?.source || fluidsFromExtraction(web.fluids).length === 0) {
        throw new Error("Nenhum manual ou fonte com os fluidos deste carro foi encontrado.");
      }
      manual = web.source;
      extraction = web;
      await setJobSources(job.id, { kind: "web", url: manual.url, title: manual.title });
    }

    const fluids = fluidsFromExtraction(extraction.fluids);
    await appendJobLog(job.id, {
      step: "fluidos",
      detail: { extraidos: fluids.map((f) => f.fluidType), citacoes: extraction.quotes, incerto: extraction.uncertain },
    });

    const curation = buildAutoCuration({
      car,
      manual,
      pages,
      fluids,
      points,
      cylinders: extraction.cylinders,
      today: new Date().toISOString().slice(0, 10),
    });
    const errors = validateAutoCuration(curation);
    if (errors.length > 0) throw new FinalError(`Curadoria inválida: ${errors.join("; ")}`);

    const { changes } = await publishCurationCore(curation, AUTO_CURATION_ACTOR, { auto: true });
    await appendJobLog(job.id, { step: "publicado", detail: { codigo: curation.layout.code, carrosVinculados: changes.length } });
    await completeJob(job.id);
    return { ok: true as const, code: curation.layout.code };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendJobLog(job.id, { step: "erro", detail: message }).catch(() => {});
    await failJob(job, message, { final: error instanceof FinalError });
    return { ok: false as const, error: message };
  }
}

function dailyLimit() {
  // Plano gratuito da Groq: 100 chamadas/dia por modelo, ~4 por carro.
  const n = Number(process.env.AUTO_CURATION_DAILY_LIMIT ?? 20);
  return Number.isFinite(n) && n > 0 ? n : 20;
}

/**
 * Pega e roda até `max` jobs (ou só o job pedido). Respeita o limite
 * diário de custo com a IA. Usado pelo cron e pelo after() do cadastro.
 */
export async function runPendingJobs(opts: { max?: number; jobId?: string } = {}) {
  if (!process.env.GROQ_API_KEY) return { ran: 0, skipped: "GROQ_API_KEY ausente" };
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const results: { id: string; ok: boolean; detail: string }[] = [];
  for (let i = 0; i < (opts.max ?? 1); i++) {
    if ((await countJobsStartedSince(startOfDay)) >= dailyLimit()) {
      return { ran: results.length, results, skipped: "limite diário atingido" };
    }
    const job = await claimNextJob(opts.jobId);
    if (!job) break;
    const r = await processJob(job);
    results.push({ id: job.id, ok: r.ok, detail: r.ok ? r.code : r.error });
    if (opts.jobId) break;
  }
  return { ran: results.length, results };
}
