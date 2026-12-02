import { json, withMobileUser } from "@/lib/api/respond";
import { absoluteUrl, vehicleSummary } from "@/lib/api/views";
import { db } from "@/lib/db/client";
import { getSelectedVehicleForUser } from "@/lib/db/queries/vehicles";
import { users } from "@/lib/db/schema";
import { DASHBOARD_FLUIDS } from "@/lib/domain/fluids";
import { FLUID_STATUS_LABEL } from "@/lib/domain/fluid-status";
import { getVehicleFluidOverview } from "@/lib/fluids/vehicle-fluids";
import { eq } from "drizzle-orm";

// Cards "Continue aprendendo" do Início do site (conteúdo chega na fase 4).
const LEARN_CARDS = [
  {
    title: "Onde fica cada fluido?",
    image: "/brand/aprender/onde-fica-cada-fluido.webp",
  },
  {
    title: "Como conferir o nível?",
    image: "/brand/aprender/como-conferir-nivel.webp",
  },
];

// GET → Início (espelho de app/(app)/inicio/page.tsx): carro selecionado,
// "Como está o seu carro?" (óleo, freio, arrefecimento) e "Continue aprendendo".
export async function GET(request: Request) {
  return withMobileUser(request, async (userId) => {
    const [user] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const vehicle = await getSelectedVehicleForUser(userId);
    // Status só existe para carro confirmado (dados técnicos dependem disso).
    const overview = vehicle?.confirmedAt
      ? await getVehicleFluidOverview(userId, vehicle)
      : null;

    return json({
      firstName: user?.name?.split(" ")[0] ?? null,
      vehicle: vehicle
        ? vehicleSummary(vehicle, overview?.statuses, request)
        : null,
      dashboard: DASHBOARD_FLUIDS.map((f) => {
        const status =
          overview?.statuses.find((s) => s.code === f.code)?.status ??
          "nao_informado";
        return {
          code: f.code,
          label: f.label,
          status,
          statusLabel: FLUID_STATUS_LABEL[status],
        };
      }),
      /** Sem confirmação, os cards não abrem o fluido (como no site). */
      dashboardLinks: overview != null,
      learn: LEARN_CARDS.map((c) => ({
        title: c.title,
        image: absoluteUrl(c.image, request),
      })),
    });
  });
}
