import { getPublishedCuration } from "@/lib/db/queries/curations";
import type { Vehicle } from "@/lib/db/queries/vehicles";
import { planEngine, planHotspots, planParts } from "@/lib/domain/bay-model";
import { sheetFromCuration } from "@/lib/domain/curation";
import {
  FLUID_STATUS_LABEL,
  type FluidStatusEntry,
  summarizeVehicle,
} from "@/lib/domain/fluid-status";
import { vehicleDisplayName, vehicleEngineLabel } from "@/lib/domain/vehicle";
import { getVehicleFluidOverview } from "@/lib/fluids/vehicle-fluids";
import { buildFluidViews } from "@/lib/fluids/view";

// Formato JSON da API do app mobile. Tudo já vem calculado no servidor
// (status, capacidade, conteúdo, posições do mapa): o app só desenha, e as
// regras continuam num lugar só.

/** URL pública das imagens do site (tutoriais, foto do cofre). */
export function absoluteUrl(path: string, request: Request) {
  return new URL(path, request.url).toString();
}

const status = (s: FluidStatusEntry) => ({
  code: s.code,
  status: s.status,
  label: FLUID_STATUS_LABEL[s.status],
  reason: s.reason,
  lastCheckAt: s.lastCheckAt?.toISOString() ?? null,
});

export function vehicleSummary(v: Vehicle, statuses: FluidStatusEntry[] | undefined) {
  const list = statuses ?? [];
  return {
    id: v.id,
    plate: v.plate,
    title: vehicleDisplayName(v),
    engineLabel: vehicleEngineLabel(v),
    version: v.version,
    currentKm: v.currentKm,
    confirmed: v.confirmedAt != null,
    hasCatalog: v.engineId != null,
    summary: summarizeVehicle(list.map((s) => s.status)),
    statuses: list.map(status),
  };
}

// Proporção da foto curada do piloto (public/brand/mapa-motor-piloto.webp).
const PHOTO_SIZE = { width: 960, height: 940 };

/** Ficha completa do carro: fluidos + mapa (foto curada ou planta gerada). */
export async function vehicleDetail(userId: string, vehicle: Vehicle, request: Request) {
  const { sheet, statuses } = await getVehicleFluidOverview(userId, vehicle);
  const fluids = await buildFluidViews(vehicle, sheet, statuses);
  const layout = sheet?.layout ?? null;

  const hotspots =
    layout?.hotspots
      .filter((h) => h.fluidType)
      .map((h) => ({ code: h.fluidType!, x: Number(h.x), y: Number(h.y) })) ?? [];
  const published = layout ? await getPublishedCuration(layout.code) : null;
  const bay = published ? sheetFromCuration(published) : null;

  let map:
    | {
        kind: "photo";
        photo: { url: string; width: number; height: number };
        hotspots: typeof hotspots;
      }
    | {
        kind: "plan";
        plan: {
          title: string;
          engine: ReturnType<typeof planEngine>;
          parts: ReturnType<typeof planParts>;
        };
        hotspots: typeof hotspots;
      }
    | null = null;
  if (layout?.imageStoragePath && hotspots.length > 0) {
    map = {
      kind: "photo",
      photo: { url: absoluteUrl(layout.imageStoragePath, request), ...PHOTO_SIZE },
      hotspots,
    };
  } else if (bay) {
    map = {
      kind: "plan",
      plan: { title: bay.title, engine: planEngine(bay), parts: planParts(bay) },
      hotspots: planHotspots(bay).map((h) => ({ code: h.fluidType, x: h.x, y: h.y })),
    };
  }

  return {
    vehicle: vehicleSummary(vehicle, statuses),
    source: fluids.find((f) => f.source)?.source?.name ?? null,
    map,
    fluids: fluids.map((f) => ({
      code: f.code,
      label: f.label,
      description: f.description,
      status: status(f.status),
      curated: f.curated,
      specification: f.specification,
      capacity: f.capacity,
      changeInterval: f.changeInterval,
      sourceNotes: f.sourceNotes,
      source: f.source
        ? {
            name: f.source.name,
            reference: f.source.reference,
            verifiedAt: f.source.verifiedAt?.toISOString() ?? null,
          }
        : null,
      content: {
        ...f.content,
        image: absoluteUrl(f.content.image, request),
        steps: f.content.steps.map((s) => ({ ...s, image: absoluteUrl(s.image, request) })),
      },
    })),
  };
}
