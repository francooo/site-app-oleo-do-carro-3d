import { error, json, withMobileUser } from "@/lib/api/respond";
import { vehicleSummary } from "@/lib/api/views";
import {
  getSelectedVehicleForUser,
  getVehiclesByUser,
} from "@/lib/db/queries/vehicles";
import { getFluidStatusesForVehicles } from "@/lib/fluids/vehicle-fluids";
import { createVehicleFromLookupForUser } from "@/lib/vehicles/plate-service";

// GET → garagem, com o carro selecionado (marca "Selecionado" do site).
export async function GET(request: Request) {
  return withMobileUser(request, async (userId) => {
    const [list, selected] = await Promise.all([
      getVehiclesByUser(userId),
      getSelectedVehicleForUser(userId),
    ]);
    const statuses = await getFluidStatusesForVehicles(userId, list);
    return json({
      selectedId: selected?.id ?? null,
      vehicles: list.map((v) => vehicleSummary(v, statuses.get(v.id), request)),
    });
  });
}

// POST { lookupId, fipeCode?, currentKm?, hasAirConditioning? } → "Sim, é o
// meu carro": cria já confirmado, vincula o motor e seleciona.
export async function POST(request: Request) {
  return withMobileUser(request, async (userId) => {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const lookupId = typeof body?.lookupId === "string" ? body.lookupId : "";
    if (!lookupId)
      return error("invalid", "Busque a placa antes de confirmar.", 422);
    const ac = body?.hasAirConditioning;
    const r = await createVehicleFromLookupForUser(userId, lookupId, {
      fipeCode: typeof body?.fipeCode === "string" ? body.fipeCode : null,
      currentKm: body?.currentKm != null ? String(body.currentKm) : null,
      hasAirConditioning:
        ac === "sim" || ac === "nao" || ac === "nao_sei" ? ac : null,
    });
    if (!r.ok) return error("invalid", r.error, 422);
    return json({ vehicleId: r.vehicleId }, 201);
  });
}
