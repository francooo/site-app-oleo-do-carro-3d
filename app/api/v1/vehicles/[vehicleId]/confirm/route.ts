import { error, json, withMobileUser } from "@/lib/api/respond";
import { confirmVehicleDataForUser } from "@/lib/vehicles/vehicle-service";

// POST → "Confirmar veículo": vincula ao motor curado, marca como conferido
// e seleciona o carro (mesma regra do botão do site).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> },
) {
  return withMobileUser(request, async (userId) => {
    const { vehicleId } = await params;
    const r = await confirmVehicleDataForUser(userId, vehicleId);
    if (!r.ok) return error("not_found", r.error, 404);
    return json({ ok: true });
  });
}
