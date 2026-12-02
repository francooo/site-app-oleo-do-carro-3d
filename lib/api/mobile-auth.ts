import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { mobileAuthCodes, mobileSessions } from "@/lib/db/schema";

// Autenticação do app mobile. O app abre /mobile/entrar no navegador (login
// do site: Google ou e-mail e senha), recebe um código de uso único e o troca
// por um token próprio. Banco guarda só hashes — um vazamento do banco não
// entrega sessões válidas.

const CODE_TTL_MS = 2 * 60 * 1000;

const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");
const newSecret = () => randomBytes(32).toString("base64url");

export async function createMobileAuthCode(userId: string) {
  const code = newSecret();
  await db
    .insert(mobileAuthCodes)
    .values({
      codeHash: hash(code),
      userId,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    });
  return code;
}

/** Código válido, não usado e dentro do prazo → token do app. Senão null. */
export async function exchangeMobileAuthCode(code: string) {
  if (!code || code.length > 100) return null;
  const [row] = await db
    .update(mobileAuthCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(mobileAuthCodes.codeHash, hash(code)),
        isNull(mobileAuthCodes.usedAt),
        gt(mobileAuthCodes.expiresAt, new Date()),
      ),
    )
    .returning({ userId: mobileAuthCodes.userId });
  if (!row) return null;
  return createMobileSession(row.userId);
}

/** Nova sessão do app para o usuário; devolve o token (só o hash fica no banco). */
export async function createMobileSession(userId: string) {
  const token = newSecret();
  await db.insert(mobileSessions).values({ userId, tokenHash: hash(token) });
  return token;
}

function bearer(request: Request) {
  const h = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m?.[1] ?? null;
}

/** userId do token do app, ou null (sem token, revogado ou inexistente). */
export async function getMobileUserId(request: Request) {
  const token = bearer(request);
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({
      id: mobileSessions.id,
      userId: mobileSessions.userId,
      lastUsedAt: mobileSessions.lastUsedAt,
    })
    .from(mobileSessions)
    .where(
      and(
        eq(mobileSessions.tokenHash, hash(token)),
        isNull(mobileSessions.revokedAt),
      ),
    )
    .limit(1);
  if (!row) return null;
  // Marca uso no máximo uma vez por hora (evita uma escrita por requisição).
  if (Date.now() - row.lastUsedAt.getTime() > 60 * 60 * 1000) {
    await db
      .update(mobileSessions)
      .set({ lastUsedAt: new Date() })
      .where(eq(mobileSessions.id, row.id));
  }
  return row.userId;
}

export async function revokeMobileToken(request: Request) {
  const token = bearer(request);
  if (!token) return;
  await db
    .update(mobileSessions)
    .set({ revokedAt: new Date() })
    .where(eq(mobileSessions.tokenHash, hash(token)));
}
