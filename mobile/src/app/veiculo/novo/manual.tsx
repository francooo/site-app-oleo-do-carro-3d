import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ErrorBox, Loading, Title } from "@/components/ui";
import { EMPTY_FORM, FormScroll, VehicleForm } from "@/components/vehicle-form";
import { api } from "@/lib/api";
import { errorMessage, useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Cadastro manual (espelho de /veiculos/novo/manual): plano B da placa.
// Depois de salvar, segue para "Confirme seu veículo", como no site.

const REASON_MESSAGE: Record<string, string> = {
  nao_encontrada: "Não encontramos essa placa. Preencha os dados do carro abaixo.",
  indisponivel: "A consulta pela placa está indisponível agora. Preencha os dados abaixo.",
  limite: "Você atingiu o limite de consultas de hoje. Preencha os dados abaixo.",
  outro_carro: "Tudo bem! Preencha os dados do seu carro abaixo.",
};

export default function CadastroManual() {
  const { placa, motivo } = useLocalSearchParams<{ placa?: string; motivo?: string }>();
  const loader = useCallback(() => api.vehicleForm(), []);
  const { data: options, error, reload } = useLoad(loader, "Não foi possível abrir o formulário.");
  const message = motivo ? REASON_MESSAGE[motivo] : undefined;

  return (
    <FormScroll>
      <Title
        lead="Cadastrar"
        highlight="veículo"
        sub="Versão e motorização deixam as instruções certas para o seu carro."
      />
      {message ? (
        <View style={styles.reason} accessibilityRole="alert">
          <MaterialCommunityIcons name="information-outline" size={20} color={colors.accent} />
          <Text style={{ flex: 1, color: colors.foreground }}>{message}</Text>
        </View>
      ) : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!options && !error ? <Loading /> : null}
      {options ? (
        <VehicleForm
          options={options}
          initial={{ ...EMPTY_FORM, plate: placa ?? "" }}
          submitLabel="Salvar veículo"
          cancelLabel="Voltar para garagem"
          onCancel={() => router.navigate("/garagem")}
          onSubmit={async (input) => {
            try {
              const { vehicleId } = await api.createManualVehicle(input);
              router.replace({ pathname: "/veiculo/[id]/confirmar", params: { id: vehicleId } });
              return null;
            } catch (e) {
              return errorMessage(e, "Não foi possível salvar o carro.");
            }
          }}
        />
      ) : null}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  reason: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.5)",
    backgroundColor: "rgba(46,31,12,0.6)",
  },
});
