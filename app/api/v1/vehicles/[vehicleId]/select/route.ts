import { error, json, withMobileUser } from "@/lib/api/respond";
import { selectVehicleForUser } from "@/lib/vehicles/vehicle-service";

// POST → seleciona o carro (garagem → card). `confirmed` diz ao app se ele
// abre o mapa ou a tela "Confirmar", como no site.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> },
) {
  return withMobileUser(request, async (userId) => {
    const { vehicleId } = await params;
    const r = await selectVehicleForUser(userId, vehicleId);
    if (!r.ok) return error("not_found", r.error, 404);
    return json({ confirmed: r.confirmed });
  });
}
