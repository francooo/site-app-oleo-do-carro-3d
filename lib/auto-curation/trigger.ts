import { after } from "next/server";

import { enqueueAutoCuration, getJobForCar } from "@/lib/db/queries/auto-curation-jobs";
import { carFromVehicle } from "@/lib/domain/auto-curation";

type VehicleForCuration = {
  make: string;
  model: string;
  year: number;
  version: string | null;
  engineDisplacement: string | null;
  fuel: string | null;
};

/**
 * Carro confirmado sem ficha → entra na curadoria automática e o job já
 * começa depois da resposta (after). O cron reprocessa o que não terminar.
 * Nunca derruba o cadastro: qualquer erro aqui só fica no log.
 */
export async function requestAutoCuration(vehicle: VehicleForCuration) {
  try {
    const r = carFromVehicle(vehicle);
    if (!r.ok) return null;
    const job = await enqueueAutoCuration(r.car);
    if (job.status === "queued" && job.nextRunAt <= new Date()) {
      try {
        after(async () => {
          const { runPendingJobs } = await import("./run-job");
          await runPendingJobs({ jobId: job.id });
        });
      } catch {
        // Fora de uma requisição (scripts): fica para o cron.
      }
    }
    return job;
  } catch (error) {
    console.error("[auto-curation] falha ao enfileirar", error);
    return null;
  }
}

export type AutoCurationState = "building" | "failed" | null;

/** Estado da curadoria automática do carro, para a tela do mapa. */
export async function autoCurationStateFor(vehicle: VehicleForCuration): Promise<AutoCurationState> {
  const r = carFromVehicle(vehicle);
  if (!r.ok) return null;
  const job = await getJobForCar(r.car);
  if (!job) return null;
  if (job.status === "queued" || job.status === "running") return "building";
  if (job.status === "failed") return "failed";
  return null;
}
