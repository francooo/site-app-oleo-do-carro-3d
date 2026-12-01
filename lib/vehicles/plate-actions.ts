"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/auth";
import { lookupPlateForUser } from "@/lib/plate-lookup/service";
import type { ActionState } from "@/lib/vehicles/actions";
import { createVehicleFromLookupForUser } from "@/lib/vehicles/plate-service";

// Server Actions são alcançáveis por POST direto: cada uma reconfere sessão.

const MANUAL_REASON = {
  not_found: "nao_encontrada",
  unavailable: "indisponivel",
  limit: "limite",
  not_configured: "indisponivel",
} as const;

/** Tela "Qual é a placa?" → consulta → "É este carro?" ou cadastro manual. */
export async function lookupPlate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user) return { error: "Sessão expirada. Faça login novamente." };

  const raw = formData.get("plate");
  const result = await lookupPlateForUser(session.user.id, typeof raw === "string" ? raw : "");

  if (result.status === "invalid") {
    return {
      error: "Placa inválida. Use o formato antigo (ABC1234) ou Mercosul (ABC1D23).",
    };
  }
  if (result.status === "found") redirect(`/veiculos/novo/placa/${result.lookupId}`);

  const params = new URLSearchParams({
    placa: result.plate,
    motivo: MANUAL_REASON[result.status],
  });
  redirect(`/veiculos/novo/manual?${params}`);
}

/** "Sim, é o meu carro": cria o veículo já confirmado e abre o mapa. */
export async function createVehicleFromLookup(
  lookupId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user) return { error: "Sessão expirada. Faça login novamente." };

  const ac = formData.get("hasAirConditioning");
  const r = await createVehicleFromLookupForUser(session.user.id, lookupId, {
    fipeCode: (formData.get("fipeCode") as string | null) ?? null,
    currentKm: (formData.get("currentKm") as string | null) ?? null,
    hasAirConditioning: ac === "sim" || ac === "nao" || ac === "nao_sei" ? ac : null,
  });
  if (!r.ok) return { error: r.error };

  revalidatePath("/", "layout");
  redirect(`/veiculos/${r.vehicleId}/mapa`);
}
