"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/auth";
import { registerFluidCheckForUser } from "@/lib/fluids/check-service";

export type CheckActionState = { error?: string } | undefined;

/** "Registrar verificação" — fim do tutorial (tela 05) e "Atualizar status" (06). */
export async function registerFluidCheck(
  vehicleId: string,
  fluidCode: string,
  _prev: CheckActionState,
  formData: FormData,
): Promise<CheckActionState> {
  const session = await auth();
  if (!session?.user) return { error: "Sessão expirada. Faça login novamente." };

  const r = await registerFluidCheckForUser(
    session.user.id,
    vehicleId,
    fluidCode,
    formData.get("result"),
    formData.get("km"),
  );
  if (!r.ok) return { error: r.error };

  revalidatePath("/", "layout");
  redirect(`/veiculos/${vehicleId}/status?registrado=${fluidCode}`);
}
