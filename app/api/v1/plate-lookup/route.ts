import { json, withMobileUser } from "@/lib/api/respond";
import {
  getLookupForUser,
  rowToPlateVehicle,
} from "@/lib/db/queries/plate-lookups";
import { pickFipeVersion, plateVehicleTitle } from "@/lib/domain/plate-vehicle";
import { FUEL_LABEL, vehicleImage } from "@/lib/domain/vehicle";
import { absoluteUrl } from "@/lib/api/views";
import { lookupPlateForUser } from "@/lib/plate-lookup/service";

// POST { plate } → mesmo serviço da tela web (cache, limites, fornecedores).
// A chave do fornecedor nunca sai do servidor; não há dado do proprietário.
export async function POST(request: Request) {
  return withMobileUser(request, async (userId) => {
    const body = (await request.json().catch(() => null)) as {
      plate?: unknown;
    } | null;
    const result = await lookupPlateForUser(
      userId,
      typeof body?.plate === "string" ? body.plate : "",
    );
    if (result.status !== "found") {
      const status =
        result.status === "invalid"
          ? 422
          : result.status === "limit"
            ? 429
            : 200;
      return json(result, status);
    }
    const row = await getLookupForUser(result.lookupId, userId);
    const vehicle = row ? rowToPlateVehicle(row) : null;
    const choice = vehicle
      ? pickFipeVersion({
          versions: vehicle.fipeVersions,
          engineDisplacement: vehicle.engineDisplacement,
        })
      : null;
    // Ficha "É este carro?" montada como na web (/veiculos/novo/placa/[id]).
    const shown = choice && !choice.ambiguous ? choice.chosen : null;
    const fuel = shown?.fuel ?? vehicle?.fuel ?? null;
    const image = vehicle ? vehicleImage(vehicle) : null;
    return json({
      ...result,
      title: vehicle ? plateVehicleTitle(vehicle) : null,
      vehicle,
      versionChoice: choice,
      spec: vehicle
        ? {
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.modelYear ?? vehicle.manufactureYear ?? 0,
            version:
              shown?.name ?? (choice?.ambiguous ? null : vehicle.version),
            engineDisplacement: vehicle.engineDisplacement,
            fuelLabel: fuel ? FUEL_LABEL[fuel] : null,
            image: image
              ? { ...image, src: absoluteUrl(image.src, request) }
              : null,
          }
        : null,
    });
  });
}
