import { error, json, withMobileUser } from "@/lib/api/respond";
import { registerFluidCheckForUser } from "@/lib/fluids/check-service";

// POST { fluid, result: "ok" | "baixo_completei" | "baixo_nao_completei", km? }
export async function POST(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> },
) {
  return withMobileUser(request, async (userId) => {
    const { vehicleId } = await params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const r = await registerFluidCheckForUser(
      userId,
      vehicleId,
      typeof body?.fluid === "string" ? body.fluid : "",
      body?.result,
      body?.km,
    );
    if (!r.ok) return error("invalid", r.error, 422);
    return json({ ok: true }, 201);
  });
}
