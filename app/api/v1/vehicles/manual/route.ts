import { error, json, withMobileUser } from "@/lib/api/respond";
import { createManualVehicleForUser } from "@/lib/vehicles/vehicle-service";

// POST { make, model, year, version?, engineDisplacement?, fuel?,
// hasAirConditioning?, currentKm?, plate? } → cadastro manual (tela
// /veiculos/novo/manual do site). O carro nasce sem confirmação.
export async function POST(request: Request) {
  return withMobileUser(request, async (userId) => {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const r = await createManualVehicleForUser(userId, (key) => body?.[key]);
    if (!r.ok) return error("invalid", r.error, 422);
    return json({ vehicleId: r.vehicleId }, 201);
  });
}
