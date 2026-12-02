import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

/**
 * E-mail e senha → usuário, ou null. Usado pelo login do site (Auth.js) e
 * pelo login do app (/api/v1/auth/login), para as duas versões aceitarem
 * exatamente as mesmas contas.
 */
export async function verifyCredentials(email: unknown, password: unknown) {
  if (typeof email !== "string" || typeof password !== "string") return null;
  const normalized = email.trim().toLowerCase();
  if (
    !normalized ||
    !password ||
    normalized.length > 320 ||
    password.length > 200
  )
    return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);
  if (!user?.passwordHash) return null;

  const bcrypt = await import("bcryptjs");
  if (!(await bcrypt.compare(password, user.passwordHash))) return null;
  return { id: user.id, email: user.email, name: user.name };
}
