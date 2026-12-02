import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";

import { ErrorBox, Loading, Title } from "@/components/ui";
import { FormScroll, VehicleForm } from "@/components/vehicle-form";
import { api, type VehicleSummary } from "@/lib/api";
import { errorMessage, useLoad } from "@/lib/use-load";

// "Editar dados" (espelho de /veiculos/[id]/editar): o mesmo formulário do
// cadastro, preenchido. Como no site, salvar desfaz a confirmação e volta
// para "Confirme seu veículo".
export default function Editar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loader = useCallback(
    () => Promise.all([api.vehicleForm(), api.vehicle(id)]),
    [id],
  );
  const { data, error, reload } = useLoad(loader, "Não foi possível abrir o formulário.");

  if (error) {
    return (
      <FormScroll>
        <ErrorBox message={error} onRetry={reload} />
      </FormScroll>
    );
  }
  if (!data) return <Loading />;
  const [options, detail] = data;

  return (
    <FormScroll>
      <Title lead="Editar" highlight="dados" sub={detail.vehicle.title} />
      <VehicleForm
        options={options}
        initial={formFrom(detail.vehicle)}
        submitLabel="Salvar alterações"
        cancelLabel="Cancelar"
        onCancel={() => router.back()}
        onSubmit={async (input) => {
          try {
            await api.updateVehicle(id, input);
            router.dismissTo({ pathname: "/veiculo/[id]/confirmar", params: { id } });
            return null;
          } catch (e) {
            return errorMessage(e, "Não foi possível salvar as alterações.");
          }
        }}
      />
    </FormScroll>
  );
}

function formFrom(v: VehicleSummary) {
  return {
    make: v.make,
    model: v.model,
    year: String(v.year),
    version: v.version ?? "",
    engineDisplacement: v.engineDisplacement ?? "",
    fuel: v.fuel ?? "",
    hasAirConditioning:
      v.hasAirConditioning == null ? ("" as const) : v.hasAirConditioning ? ("sim" as const) : ("nao" as const),
    currentKm: v.currentKm != null ? String(v.currentKm) : "",
    plate: v.plate ?? "",
  };
}
