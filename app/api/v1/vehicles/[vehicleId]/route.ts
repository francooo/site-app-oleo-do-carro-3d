import { error, json, withMobileUser } from "@/lib/api/respond";
import { vehicleDetail } from "@/lib/api/views";
import { getVehicleByIdForUser } from "@/lib/db/queries/vehicles";
import { updateVehicleDataForUser } from "@/lib/vehicles/vehicle-service";

// GET → ficha completa do carro (fluidos, status, tutorial e mapa).
export async function GET(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> },
) {
  return withMobileUser(request, async (userId) => {
    const { vehicleId } = await params;
    const vehicle = await getVehicleByIdForUser(userId, vehicleId);
    if (!vehicle) return error("not_found", "Veículo não encontrado.", 404);
    return json(await vehicleDetail(userId, vehicle, request));
  });
}

// PATCH { mesmos campos do cadastro manual } → "Editar dados". Como no site,
// editar desfaz a confirmação: o carro volta para "Confirmar".
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> },
) {
  return withMobileUser(request, async (userId) => {
    const { vehicleId } = await params;
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const r = await updateVehicleDataForUser(
      userId,
      vehicleId,
      (key) => body?.[key],
    );
    if (!r.ok)
      return error(
        r.notFound ? "not_found" : "invalid",
        r.error,
        r.notFound ? 404 : 422,
      );
    return json({ ok: true });
  });
}
