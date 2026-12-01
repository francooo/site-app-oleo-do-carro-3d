import { NextResponse } from "next/server";

import { createMobileAuthCode } from "@/lib/api/mobile-auth";
import { auth } from "@/lib/auth/auth";

// Login do app mobile pelo navegador. O app abre esta URL; sem sessão, vai
// para o login do site (Google ou e-mail e senha) e volta aqui. Com sessão,
// devolve ao app um código de uso único (2 min) pelo esquema fluidofacil://.
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/login?next=/mobile/entrar", request.url));
  }
  const code = await createMobileAuthCode(session.user.id);
  return NextResponse.redirect(`fluidofacil://auth?code=${encodeURIComponent(code)}`);
}
