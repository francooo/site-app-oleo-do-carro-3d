import { setSelectedVehicle } from "@/lib/db/queries/preferences";
import {
  confirmVehicleForUser,
  createVehicleForUser,
  getVehicleByIdForUser,
  updateVehicleForUser,
} from "@/lib/db/queries/vehicles";
import { parseVehicleInput } from "@/lib/domain/vehicle";
import { isValidPlateFormat } from "@/lib/plate";
import { requestAutoCuration } from "@/lib/auto-curation/trigger";
import { linkVehicleEngine } from "@/lib/vehicles/engine-link";

// Regras de cadastro, edição, confirmação e seleção do carro, usadas pelas
// Server Actions do site (lib/vehicles/actions.ts) e pela API do app
// (/api/v1/vehicles/*): as duas versões seguem exatamente o mesmo caminho.

type Result<T = object> =
  ({ ok: true } & T) | { ok: false; error: string; notFound?: boolean };

const UNIQUE_VIOLATION = "23505";
const isUniqueViolation = (error: unknown) =>
  !!error &&
  typeof error === "object" &&
  "code" in error &&
  error.code === UNIQUE_VIOLATION;

/** Valida o formulário do carro (FormData na web, objeto JSON no app). */
export function parseVehicleForm(get: (key: string) => unknown) {
  // JSON do app pode mandar ano e km como número; o validador lê texto.
  const parsed = parseVehicleInput((key) => {
    const value = get(key);
    return typeof value === "number" ? String(value) : value;
  });
  if (
    parsed.ok &&
    parsed.data.plate &&
    !isValidPlateFormat(parsed.data.plate)
  ) {
    return {
      ok: false as const,
      error:
        "Placa inválida. Use o formato antigo (ABC1234) ou Mercosul (ABC1D23).",
    };
  }
  return parsed;
}

/** Cadastro manual: cria o carro ainda não confirmado (segue para "Confirmar"). */
export async function createManualVehicleForUser(
  userId: string,
  get: (key: string) => unknown,
): Promise<Result<{ vehicleId: string }>> {
  const parsed = parseVehicleForm(get);
  if (!parsed.ok) return parsed;
  try {
    const vehicle = await createVehicleForUser(userId, parsed.data);
    return { ok: true, vehicleId: vehicle.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: "Você já tem um veículo com essa placa cadastrado.",
      };
    }
    throw error;
  }
}

/** Editar dados: a edição desfaz a confirmação (o carro volta para "Confirmar"). */
export async function updateVehicleDataForUser(
  userId: string,
  vehicleId: string,
  get: (key: string) => unknown,
): Promise<Result> {
  const current = await getVehicleByIdForUser(userId, vehicleId);
  if (!current)
    return { ok: false, error: "Veículo não encontrado.", notFound: true };
  const parsed = parseVehicleForm(get);
  if (!parsed.ok) return parsed;
  try {
    await updateVehicleForUser(
      userId,
      vehicleId,
      parsed.data,
      current.currentKm,
    );
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: "Você já tem outro veículo com essa placa cadastrado.",
      };
    }
    throw error;
  }
}

/** "Confirmar veículo": vincula ao motor curado, marca como conferido e seleciona. */
export async function confirmVehicleDataForUser(
  userId: string,
  vehicleId: string,
): Promise<Result> {
  const vehicle = await getVehicleByIdForUser(userId, vehicleId);
  if (!vehicle)
    return { ok: false, error: "Veículo não encontrado.", notFound: true };
  const engineId = await linkVehicleEngine(userId, vehicle);
  await confirmVehicleForUser(userId, vehicle.id);
  if (!engineId) await requestAutoCuration(vehicle);
  await setSelectedVehicle(userId, vehicle.id);
  return { ok: true };
}

/**
 * Seleciona o carro (garagem → card). Carros confirmados antes da curadoria
 * existir (ou de ela mudar) são revinculados ao motor aqui.
 */
export async function selectVehicleForUser(
  userId: string,
  vehicleId: string,
): Promise<Result<{ confirmed: boolean }>> {
  const vehicle = await getVehicleByIdForUser(userId, vehicleId);
  if (!vehicle)
    return { ok: false, error: "Veículo não encontrado.", notFound: true };
  if (vehicle.confirmedAt) {
    const engineId = await linkVehicleEngine(userId, vehicle);
    if (!engineId) await requestAutoCuration(vehicle);
  }
  await setSelectedVehicle(userId, vehicle.id);
  return { ok: true, confirmed: vehicle.confirmedAt != null };
}
