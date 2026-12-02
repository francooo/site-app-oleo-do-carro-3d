import { createMobileSession } from "@/lib/api/mobile-auth";
import { error, json } from "@/lib/api/respond";
import { verifyCredentials } from "@/lib/auth/credentials";

// POST { email, password } → { token }. Login por e-mail e senha na tela do
// próprio app, com as mesmas contas e a mesma checagem do login do site.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    password?: unknown;
  } | null;
  const user = await verifyCredentials(body?.email, body?.password);
  if (!user)
    return error("invalid_credentials", "E-mail ou senha inválidos.", 401);
  return json({ token: await createMobileSession(user.id) });
}
