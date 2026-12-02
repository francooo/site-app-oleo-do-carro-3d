import { json, withMobileUser } from "@/lib/api/respond";
import {
  COMMON_MAKES,
  ENGINE_DISPLACEMENTS,
  FUEL_LABEL,
  FUEL_TYPES,
  vehicleYearOptions,
} from "@/lib/domain/vehicle";

// GET → opções do formulário do carro (cadastro manual e edição), as mesmas
// listas do site (components/vehicle/vehicle-form.tsx). Vêm daqui para o app
// nunca ficar com uma lista diferente da web.
export async function GET(request: Request) {
  return withMobileUser(request, async () =>
    json({
      makes: COMMON_MAKES,
      years: vehicleYearOptions(),
      engineDisplacements: ENGINE_DISPLACEMENTS,
      fuels: FUEL_TYPES.map((value) => ({ value, label: FUEL_LABEL[value] })),
    }),
  );
}
