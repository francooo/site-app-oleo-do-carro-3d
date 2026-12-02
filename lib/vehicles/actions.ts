"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/auth";
import {
  confirmVehicleDataForUser,
  createManualVehicleForUser,
  selectVehicleForUser,
  updateVehicleDataForUser,
} from "@/lib/vehicles/vehicle-service";

// Server Actions são alcançáveis por POST direto (docs Next 16, "Mutating
// Data"): toda action revalida sessão e posse do veículo por conta própria.
// As regras ficam em lib/vehicles/vehicle-service.ts, as mesmas da API do app.

export type ActionState = { error?: string } | undefined;

export async function createVehicle(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user)
    return { error: "Sessão expirada. Faça login novamente." };

  const r = await createManualVehicleForUser(session.user.id, (key) =>
    formData.get(key),
  );
  if (!r.ok) return { error: r.error };

  revalidatePath("/garagem");
  redirect(`/veiculos/${r.vehicleId}/confirmar`);
}

export async function updateVehicle(
  vehicleId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user)
    return { error: "Sessão expirada. Faça login novamente." };

  const r = await updateVehicleDataForUser(session.user.id, vehicleId, (key) =>
    formData.get(key),
  );
  if (!r.ok) return { error: r.error };

  revalidatePath("/", "layout");
  redirect(`/veiculos/${vehicleId}/confirmar`);
}

/** "Confirmar veículo" (tela 03): marca como conferido e já seleciona o carro. */
export async function confirmVehicle(vehicleId: string) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const r = await confirmVehicleDataForUser(session.user.id, vehicleId);
  if (!r.ok) redirect("/garagem");
  revalidatePath("/", "layout");
  redirect("/inicio");
}

/**
 * Seleciona o carro (garagem → card) e abre o mapa de fluidos dele ("Minha
 * garagem → Selecionar carro → Mapa"). Carros ainda não conferidos passam
 * primeiro pela confirmação.
 */
export async function selectVehicle(vehicleId: string) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const r = await selectVehicleForUser(session.user.id, vehicleId);
  if (!r.ok) redirect("/garagem");
  revalidatePath("/", "layout");
  redirect(
    r.confirmed
      ? `/veiculos/${vehicleId}/mapa`
      : `/veiculos/${vehicleId}/confirmar`,
  );
}
