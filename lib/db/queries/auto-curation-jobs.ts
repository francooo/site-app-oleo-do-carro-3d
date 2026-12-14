import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { autoCurationJobs } from "@/lib/db/schema";
import { type AutoCurationCar, autoCode, dedupeKey } from "@/lib/domain/auto-curation";

// Fila da curadoria automática. Catálogo, não dado de usuário: o job não
// guarda placa, dono nem km — só o modelo que precisa de ficha.

export type AutoCurationJob = typeof autoCurationJobs.$inferSelect;
export type JobLogEntry = { at: string; step: string; detail?: unknown };

/** Tentativas antes de desistir, e espera entre elas (min). */
export const MAX_ATTEMPTS = 3;
const BACKOFF_MIN = [5, 30, 360];
/** Job "running" parado há mais que isso morreu no meio (timeout da função). */
const STALE_RUNNING_MIN = 15;

/**
 * Enfileira o carro (um job por modelo-ano-motor). Job que já existe não é
 * duplicado; só acrescenta a versão nova. Devolve o job.
 */
export async function enqueueAutoCuration(car: AutoCurationCar): Promise<AutoCurationJob> {
  const key = dedupeKey(car);
  const [job] = await db
    .insert(autoCurationJobs)
    .values({
      dedupeKey: key,
      make: car.make,
      model: car.model,
      year: car.year,
      engineDisplacement: car.engineDisplacement,
      fuel: car.fuel,
      turbo: car.turbo,
      versions: car.versions,
      engineCode: autoCode(car),
      layoutCode: autoCode(car),
    })
    .onConflictDoUpdate({
      target: autoCurationJobs.dedupeKey,
      set: {
        versions: sql`(select coalesce(jsonb_agg(distinct v), '[]'::jsonb) from jsonb_array_elements(${autoCurationJobs.versions} || ${JSON.stringify(car.versions)}::jsonb) v)`,
        updatedAt: new Date(),
      },
    })
    .returning();
  return job;
}

/**
 * Pega o próximo job pronto para rodar e marca "running" na mesma
 * instrução (dois workers nunca pegam o mesmo). Também recupera jobs
 * "running" abandonados por timeout.
 */
export async function claimNextJob(id?: string): Promise<AutoCurationJob | null> {
  const result = await db.execute<{ id: string }>(sql`
    update auto_curation_jobs set
      status = 'running',
      attempts = attempts + 1,
      started_at = now(),
      updated_at = now()
    where id = (
      select id from auto_curation_jobs
      where ${id ? sql`id = ${id} and ` : sql``}(
        (status = 'queued' and next_run_at <= now())
        or (status = 'running' and started_at < now() - make_interval(mins => ${STALE_RUNNING_MIN}))
      )
      order by next_run_at
      limit 1
      for update skip locked
    )
    returning id
  `);
  const claimedId = result.rows[0]?.id;
  if (!claimedId) return null;
  return getJob(claimedId);
}

export async function getJob(id: string) {
  const [job] = await db.select().from(autoCurationJobs).where(eq(autoCurationJobs.id, id));
  return job ?? null;
}

export async function getJobForCar(car: AutoCurationCar) {
  const [job] = await db
    .select()
    .from(autoCurationJobs)
    .where(eq(autoCurationJobs.dedupeKey, dedupeKey(car)));
  return job ?? null;
}

export async function appendJobLog(id: string, entry: Omit<JobLogEntry, "at">) {
  const row: JobLogEntry = { at: new Date().toISOString(), ...entry };
  await db
    .update(autoCurationJobs)
    .set({
      log: sql`${autoCurationJobs.log} || ${JSON.stringify([row])}::jsonb`,
      updatedAt: new Date(),
    })
    .where(eq(autoCurationJobs.id, id));
}

export async function setJobSources(id: string, sources: unknown) {
  await db
    .update(autoCurationJobs)
    .set({ sources, updatedAt: new Date() })
    .where(eq(autoCurationJobs.id, id));
}

export async function completeJob(id: string) {
  const now = new Date();
  await db
    .update(autoCurationJobs)
    .set({ status: "published", lastError: null, finishedAt: now, updatedAt: now })
    .where(eq(autoCurationJobs.id, id));
}

/** Erro: volta para a fila com espera crescente, ou "failed" na última tentativa. */
export async function failJob(job: AutoCurationJob, error: string, opts: { final?: boolean } = {}) {
  const now = new Date();
  const final = opts.final || job.attempts >= MAX_ATTEMPTS;
  const wait = BACKOFF_MIN[Math.min(job.attempts, BACKOFF_MIN.length) - 1] ?? 360;
  await db
    .update(autoCurationJobs)
    .set({
      status: final ? "failed" : "queued",
      lastError: error.slice(0, 1000),
      nextRunAt: new Date(now.getTime() + wait * 60_000),
      finishedAt: final ? now : null,
      updatedAt: now,
    })
    .where(eq(autoCurationJobs.id, job.id));
}

/** Volta o job para a fila agora, com as tentativas zeradas (painel /curadoria). */
export async function requeueJob(id: string) {
  await db
    .update(autoCurationJobs)
    .set({ status: "queued", attempts: 0, nextRunAt: new Date(), lastError: null, updatedAt: new Date() })
    .where(eq(autoCurationJobs.id, id));
}

export async function markJobRevoked(id: string) {
  await db
    .update(autoCurationJobs)
    .set({ status: "revoked", updatedAt: new Date() })
    .where(eq(autoCurationJobs.id, id));
}

export async function listJobs(limit = 100) {
  return db.select().from(autoCurationJobs).orderBy(desc(autoCurationJobs.updatedAt)).limit(limit);
}

/** Jobs iniciados hoje (limite diário de custo com a IA). */
export async function countJobsStartedSince(since: Date) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(autoCurationJobs)
    .where(
      and(
        gte(autoCurationJobs.startedAt, since),
        inArray(autoCurationJobs.status, ["running", "published", "failed", "queued"]),
      ),
    );
  return row?.n ?? 0;
}

/** Ids de jobs prontos para rodar (worker do cron). */
export async function listRunnableJobIds(limit: number) {
  const rows = await db
    .select({ id: autoCurationJobs.id })
    .from(autoCurationJobs)
    .where(and(eq(autoCurationJobs.status, "queued"), lte(autoCurationJobs.nextRunAt, new Date())))
    .orderBy(autoCurationJobs.nextRunAt)
    .limit(limit);
  return rows.map((r) => r.id);
}
