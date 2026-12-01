import { NextResponse } from "next/server";

import { getMobileUserId } from "./mobile-auth";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const error = (code: string, message: string, status: number) =>
  NextResponse.json({ error: code, message }, { status });

/**
 * Rota da API do app: resolve o usuário pelo token ou responde 401. Cada
 * consulta abaixo continua filtrando por esse userId (mesma regra do site).
 */
export async function withMobileUser(
  request: Request,
  handler: (userId: string) => Promise<Response>,
) {
  const userId = await getMobileUserId(request);
  if (!userId) return error("unauthorized", "Sessão expirada. Entre de novo.", 401);
  return handler(userId);
}
