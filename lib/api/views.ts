import { autoCurationStateFor } from "@/lib/auto-curation/trigger";
import { getPublishedCuration } from "@/lib/db/queries/curations";
import type { Vehicle } from "@/lib/db/queries/vehicles";
import {
  getLayoutVisuals,
  planEngine,
  planHotspots,
  planParts,
} from "@/lib/domain/bay-model";
import { sheetFromCuration } from "@/lib/domain/curation";
import {
  FLUID_STATUS_LABEL,
  type FluidStatusEntry,
  summarizeVehicle,
} from "@/lib/domain/fluid-status";
import {
  FUEL_LABEL,
  joinFieldLabels,
  missingConfirmationFields,
  vehicleDisplayName,
  vehicleEngineLabel,
  vehicleImage,
} from "@/lib/domain/vehicle";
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

export function vehicleSummary(
  v: Vehicle,
  statuses: FluidStatusEntry[] | undefined,
  request: Request,
) {
  const list = statuses ?? [];
  const image = vehicleImage(v);
  return {
    id: v.id,
    plate: v.plate,
    title: vehicleDisplayName(v),
    engineLabel: vehicleEngineLabel(v),
    // Mesmos campos do formulário e da lista "ícone + valor" do site.
    make: v.make,
    model: v.model,
    year: v.year,
    version: v.version,
    engineDisplacement: v.engineDisplacement,
    fuel: v.fuel,
    fuelLabel: v.fuel ? FUEL_LABEL[v.fuel] : null,
    hasAirConditioning: v.hasAirConditioning,
    currentKm: v.currentKm,
    confirmed: v.confirmedAt != null,
    /** Campos que faltam para os dados técnicos ("versão e motorização"). */
    missing: joinFieldLabels(missingConfirmationFields(v)) || null,
    image: image ? { ...image, src: absoluteUrl(image.src, request) } : null,
    hasCatalog: v.engineId != null,
    summary: summarizeVehicle(list.map((s) => s.status)),
    statuses: list.map(status),
  };
}

// Proporção da foto curada do piloto (public/brand/mapa-motor-piloto.webp).
const PHOTO_SIZE = { width: 960, height: 940 };

/** Ficha completa do carro: fluidos + mapa (foto curada ou planta gerada). */
export async function vehicleDetail(
  userId: string,
  vehicle: Vehicle,
  request: Request,
) {
  const { sheet, statuses } = await getVehicleFluidOverview(userId, vehicle);
  const fluids = await buildFluidViews(vehicle, sheet, statuses);
  const layout = sheet?.layout ?? null;

  const hotspots =
    layout?.hotspots
      .filter((h) => h.fluidType)
      .map((h) => ({ code: h.fluidType!, x: Number(h.x), y: Number(h.y) })) ??
    [];
  const published = layout ? await getPublishedCuration(layout.code) : null;
  // Mesma origem da web (mapa/page.tsx): cena 3D e planta 2D da ficha.
  const { sheet: bay, scene } = getLayoutVisuals(
    layout?.code,
    published ? sheetFromCuration(published) : null,
  );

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
      photo: {
        url: absoluteUrl(layout.imageStoragePath, request),
        ...PHOTO_SIZE,
      },
      hotspots,
    };
  } else if (bay) {
    map = {
      kind: "plan",
      plan: {
        title: bay.title,
        engine: planEngine(bay),
        parts: planParts(bay),
      },
      hotspots: planHotspots(bay).map((h) => ({
        code: h.fluidType,
        x: h.x,
        y: h.y,
      })),
    };
  }

  return {
    vehicle: vehicleSummary(vehicle, statuses, request),
    source: fluids.find((f) => f.source)?.source?.name ?? null,
    /** Há ficha técnica (mesmo sem mapa): muda o aviso do mapa vazio. */
    hasSheet: sheet != null,
    /** Sem ficha: "building" = a IA está montando os dados (o app recarrega). */
    autoCuration: sheet ? null : await autoCurationStateFor(vehicle),
    map,
    /** Cena 3D do cofre (lib/domain/engine-scene.ts), só quando há mapa. */
    scene: map ? scene : null,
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
        steps: f.content.steps.map((s) => ({
          ...s,
          image: absoluteUrl(s.image, request),
        })),
      },
    })),
  };
}
