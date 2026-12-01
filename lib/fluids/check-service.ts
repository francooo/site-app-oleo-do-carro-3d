import { createFluidCheck } from "@/lib/db/queries/maintenance";
import { bumpVehicleKm, getVehicleByIdForUser } from "@/lib/db/queries/vehicles";
import { CHECK_RESULT_LABEL, type CheckResult } from "@/lib/domain/fluid-status";
import { fluidLabel, isTrackedFluid } from "@/lib/domain/fluids";

// "Registrar verificação": regra única para a tela web e a API do app.

const RESULTS = Object.keys(CHECK_RESULT_LABEL) as CheckResult[];

export async function registerFluidCheckForUser(
  userId: string,
  vehicleId: string,
  fluidCode: string,
  result: unknown,
  kmInput: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isTrackedFluid(fluidCode)) return { ok: false, error: "Fluido inválido." };
  const vehicle = await getVehicleByIdForUser(userId, vehicleId);
  if (!vehicle) return { ok: false, error: "Veículo não encontrado." };
  if (typeof result !== "string" || !(RESULTS as string[]).includes(result)) {
    return { ok: false, error: "Escolha como estava o nível." };
  }

  const kmRaw = String(kmInput ?? "")
    .trim()
    .replace(/\./g, "");
  let km: number | null = null;
  if (kmRaw) {
    km = Number(kmRaw);
    if (!Number.isInteger(km) || km < 0 || km > 2_000_000) {
      return { ok: false, error: "Quilometragem inválida." };
    }
  }

  await createFluidCheck(vehicle.id, {
    fluidType: fluidCode,
    fluidLabel: fluidLabel(fluidCode),
    checkResult: result as CheckResult,
    km,
  });
  if (km != null) await bumpVehicleKm(userId, vehicle.id, km);
  return { ok: true };
}
