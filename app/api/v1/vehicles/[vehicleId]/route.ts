import { error, json, withMobileUser } from "@/lib/api/respond";
import { vehicleDetail } from "@/lib/api/views";
import { getVehicleByIdForUser } from "@/lib/db/queries/vehicles";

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
