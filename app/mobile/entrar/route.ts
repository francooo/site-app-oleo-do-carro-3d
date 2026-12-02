import { NextResponse } from "next/server";

import { createMobileAuthCode } from "@/lib/api/mobile-auth";
import { auth, signIn } from "@/lib/auth/auth";

const BACK = "/mobile/entrar";

// Login do app mobile pelo navegador. A tela de login fica no próprio app
// (igual à do site); o navegador só entra em cena para:
//   ?via=google   → direto para o Google, sem passar pela tela do site
//   ?via=cadastro → cadastro do site
//   (sem via)     → login do site (Google ou e-mail e senha)
// Com sessão, devolve ao app um código de uso único (2 min) pelo esquema
// fluidofacil://auth, que o app troca por um token em /api/v1/auth/exchange.
export async function GET(request: Request) {
  const session = await auth();
  if (session?.user?.id) {
    const code = await createMobileAuthCode(session.user.id);
    return NextResponse.redirect(
      `fluidofacil://auth?code=${encodeURIComponent(code)}`,
    );
  }

  const via = new URL(request.url).searchParams.get("via");
  if (via === "google") {
    // Lança o redirect para o Google; na volta, cai aqui de novo já com sessão.
    await signIn("google", { redirectTo: BACK });
  }
  const page = via === "cadastro" ? "/signup" : "/login";
  return NextResponse.redirect(new URL(`${page}?next=${BACK}`, request.url));
}
