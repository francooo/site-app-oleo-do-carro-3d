import { exchangeMobileAuthCode } from "@/lib/api/mobile-auth";
import { error, json } from "@/lib/api/respond";

// POST { code } → { token }. O código vem de /mobile/entrar (uso único, 2 min).
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const token = await exchangeMobileAuthCode(code);
  if (!token) return error("invalid_code", "O login expirou. Tente entrar de novo.", 400);
  return json({ token });
}
