import { getLookupForUser, rowToPlateVehicle } from "@/lib/db/queries/plate-lookups";
import { setSelectedVehicle } from "@/lib/db/queries/preferences";
import { createVehicleFromPlateForUser } from "@/lib/db/queries/vehicles";
import { displacementFromName, pickFipeVersion } from "@/lib/domain/plate-vehicle";
import { requestAutoCuration } from "@/lib/auto-curation/trigger";
import { linkVehicleEngine } from "@/lib/vehicles/engine-link";

// "Sim, é o meu carro": regra única para a tela web (Server Action) e a API
// do app mobile. Cria o veículo já confirmado, vincula o motor e seleciona.

export type ConfirmFromLookupInput = {
  /** Versão FIPE escolhida quando havia opções (senão, a mais provável). */
  fipeCode?: string | null;
  /** Texto como digitado ("45.000"). */
  currentKm?: string | null;
  hasAirConditioning?: "sim" | "nao" | "nao_sei" | null;
};

const UNIQUE_VIOLATION = "23505";

export async function createVehicleFromLookupForUser(
  userId: string,
  lookupId: string,
  input: ConfirmFromLookupInput,
): Promise<{ ok: true; vehicleId: string } | { ok: false; error: string }> {
  const row = await getLookupForUser(lookupId, userId);
  const plateVehicle = row ? rowToPlateVehicle(row) : null;
  if (!row || !plateVehicle)
    return { ok: false, error: "Consulta não encontrada. Busque a placa de novo." };
  if (!plateVehicle.modelYear) {
    return { ok: false, error: "A consulta não trouxe o ano do carro. Use o cadastro manual." };
  }

  const choice = pickFipeVersion({
    versions: plateVehicle.fipeVersions,
    engineDisplacement: plateVehicle.engineDisplacement,
  });
  const chosen =
    plateVehicle.fipeVersions.find((v) => v.code === input.fipeCode) ?? choice.chosen ?? null;

  const kmRaw = String(input.currentKm ?? "")
    .replace(/\./g, "")
    .trim();
  const currentKm = kmRaw ? Number(kmRaw) : null;
  if (
    currentKm != null &&
    (!Number.isInteger(currentKm) || currentKm < 0 || currentKm > 2_000_000)
  ) {
    return { ok: false, error: "Quilometragem inválida." };
  }
  const ac = input.hasAirConditioning;

  const version = chosen?.name || plateVehicle.version;
  try {
    const vehicle = await createVehicleFromPlateForUser(userId, {
      plate: plateVehicle.plate,
      make: plateVehicle.make,
      model: plateVehicle.model,
      year: plateVehicle.modelYear,
      version: version ? version.slice(0, 60) : null,
      engineDisplacement: displacementFromName(chosen?.name) ?? plateVehicle.engineDisplacement,
      fuel: chosen?.fuel ?? plateVehicle.fuel,
      hasAirConditioning: ac === "sim" ? true : ac === "nao" ? false : null,
      currentKm,
      fipeCode: chosen?.code ?? plateVehicle.fipeCode,
      plateLookupId: row.id,
    });
    const engineId = await linkVehicleEngine(userId, vehicle!);
    if (!engineId) await requestAutoCuration(vehicle!);
    await setSelectedVehicle(userId, vehicle!.id);
    return { ok: true, vehicleId: vehicle!.id };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === UNIQUE_VIOLATION) {
      return { ok: false, error: "Você já tem um veículo com essa placa cadastrado." };
    }
    throw error;
  }
}
