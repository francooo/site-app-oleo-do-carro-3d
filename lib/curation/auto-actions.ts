"use server";

import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { revalidatePath } from "next/cache";

import { getCuratorSession } from "@/lib/auth/curator";
import { relinkAllVehicles } from "@/lib/catalog/relink";
import { db } from "@/lib/db/client";
import {
  enqueueAutoCuration,
  getJob,
  markJobRevoked,
  requeueJob,
} from "@/lib/db/queries/auto-curation-jobs";
import { curations, engines, trimEngineCandidates } from "@/lib/db/schema";
import { listUncuratedVehicles } from "@/lib/db/queries/curation-queue";
import { carFromVehicle } from "@/lib/domain/auto-curation";

// Painel da curadoria automática em /curadoria: acompanhar, reprocessar e
// revogar. Toda chamada confere o curador (CURATOR_EMAILS).

async function requireCurator() {
  const curator = await getCuratorSession();
  if (!curator) throw new Error("Acesso restrito à equipe de curadoria.");
  return curator;
}

function kick(jobId?: string) {
  after(async () => {
    const { runPendingJobs } = await import("@/lib/auto-curation/run-job");
    await runPendingJobs(jobId ? { jobId } : { max: 1 });
  });
}

/** Volta o job para a fila e já começa a rodar. */
export async function reprocessJob(jobId: string) {
  await requireCurator();
  await requeueJob(jobId);
  kick(jobId);
  revalidatePath("/curadoria");
  return { ok: true as const };
}

/**
 * Revoga uma publicação automática: o carro sai do ar (volta a "sem dados"),
 * mas nada é apagado — o arquivo publicado fica na curadoria como histórico
 * e o job fica "revogado" (não roda de novo sozinho).
 */
export async function revokeJob(jobId: string) {
  const { email } = await requireCurator();
  const job = await getJob(jobId);
  if (!job?.engineCode || !job.layoutCode) return { ok: false as const, error: "Job sem publicação." };

  const [engine] = await db.select().from(engines).where(eq(engines.code, job.engineCode));
  if (engine) {
    // Desfaz só o vínculo modelo/ano → motor; motor, fluidos e fonte ficam.
    await db.delete(trimEngineCandidates).where(eq(trimEngineCandidates.engineId, engine.id));
  }
  await db
    .update(curations)
    .set({ status: "draft", hasUnpublishedChanges: true, updatedByEmail: email, updatedAt: new Date() })
    .where(and(eq(curations.layoutCode, job.layoutCode), eq(curations.status, "published")));
  await markJobRevoked(jobId);
  await relinkAllVehicles();
  revalidatePath("/", "layout");
  return { ok: true as const };
}

/** Enfileira todos os carros confirmados que ainda não têm ficha. */
export async function enqueueAllUncurated() {
  await requireCurator();
  const cars = await listUncuratedVehicles();
  let queued = 0;
  for (const v of cars) {
    const r = carFromVehicle(v);
    if (!r.ok) continue;
    const job = await enqueueAutoCuration(r.car);
    if (job.status === "queued") queued++;
  }
  kick();
  revalidatePath("/curadoria");
  return { ok: true as const, queued };
}

/** Roda o próximo job agora (sem esperar o cron). */
export async function runNextJob() {
  await requireCurator();
  kick();
  return { ok: true as const };
}
