import { and, count, isNotNull, isNull, max, min, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { vehicles } from "@/lib/db/schema";

// Fila de curadoria: carros confirmados que ainda não têm motor curado,
// agrupados por modelo e motor. É a ÚNICA leitura de `vehicles` que cruza
// usuários — por isso devolve só o agregado (sem id, placa, km nem dono) e é
// usada apenas em /curadoria, que confere o curador antes.

export type CurationQueueEntry = {
  make: string;
  model: string;
  engineDisplacement: string | null;
  fuel: string | null;
  yearFrom: number;
  yearTo: number;
  /** Versões digitadas/consultadas (ex.: "LTZ HB AT"), para o curador ver turbo etc. */
  versions: string[];
  /** Quantos carros estão esperando este motor. */
  waiting: number;
};

export async function listCurationQueue(): Promise<CurationQueueEntry[]> {
  const make = sql<string>`initcap(trim(${vehicles.make}))`;
  const model = sql<string>`initcap(trim(${vehicles.model}))`;
  const rows = await db
    .select({
      make,
      model,
      engineDisplacement: vehicles.engineDisplacement,
      fuel: vehicles.fuel,
      yearFrom: min(vehicles.year),
      yearTo: max(vehicles.year),
      versions: sql<
        (string | null)[]
      >`array_agg(distinct nullif(trim(${vehicles.version}), ''))`,
      waiting: count(),
    })
    .from(vehicles)
    .where(and(isNull(vehicles.engineId), isNotNull(vehicles.confirmedAt)))
    .groupBy(make, model, vehicles.engineDisplacement, vehicles.fuel)
    .orderBy(sql`count(*) desc`, make, model);

  return rows.map((r) => ({
    ...r,
    fuel: r.fuel ?? null,
    yearFrom: r.yearFrom ?? 0,
    yearTo: r.yearTo ?? 0,
    versions: (r.versions ?? []).filter((v): v is string => !!v),
  }));
}

/**
 * Combinações distintas de carro sem ficha (sem id, placa ou dono), para
 * enfileirar na curadoria automática (backfill).
 */
export async function listUncuratedVehicles() {
  return db
    .selectDistinct({
      make: vehicles.make,
      model: vehicles.model,
      year: vehicles.year,
      version: vehicles.version,
      engineDisplacement: vehicles.engineDisplacement,
      fuel: vehicles.fuel,
    })
    .from(vehicles)
    .where(and(isNull(vehicles.engineId), isNotNull(vehicles.confirmedAt)));
}
