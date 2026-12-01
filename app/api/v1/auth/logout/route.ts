import { revokeMobileToken } from "@/lib/api/mobile-auth";
import { json } from "@/lib/api/respond";

// POST → revoga o token deste aparelho.
export async function POST(request: Request) {
  await revokeMobileToken(request);
  return json({ ok: true });
}
