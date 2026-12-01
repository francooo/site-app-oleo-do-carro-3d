// Para onde voltar depois do login. Só destinos internos conhecidos — um
// "next" livre viraria redirecionamento aberto (phishing usando nosso login).
const ALLOWED = ["/mobile/entrar"];

export function safeNextPath(value: unknown, fallback = "/inicio") {
  return typeof value === "string" && ALLOWED.includes(value) ? value : fallback;
}
