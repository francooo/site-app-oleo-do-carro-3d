import { eq } from "drizzle-orm";

import { json, withMobileUser } from "@/lib/api/respond";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export async function GET(request: Request) {
  return withMobileUser(request, async (userId) => {
    const [u] = await db
      .select({ name: users.name, email: users.email, image: users.image })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return json({ user: u ?? null });
  });
}
