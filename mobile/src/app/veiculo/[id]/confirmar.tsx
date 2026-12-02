import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button, Card, ErrorBox, Loading, Screen, Title, text } from "@/components/ui";
import { SpecList, VehicleImage } from "@/components/vehicle";
import { api } from "@/lib/api";
import { errorMessage, useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// "Confirme seu veículo" (espelho de /veiculos/[id]/confirmar): conferir a
// versão antes dos dados técnicos. Dado faltando gera aviso, mas não
// bloqueia. Confirmar vincula ao motor curado, seleciona e volta ao Início.
export default function Confirmar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o carro.");
  const [busy, setBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  if (error) {
    return (
      <Screen>
        <ErrorBox message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) return <Loading />;
  const v = data.vehicle;

  const confirm = async () => {
    setConfirmError(null);
    setBusy(true);
    try {
      await api.confirmVehicleData(v.id);
      router.dismissTo("/");
    } catch (e) {
      setConfirmError(errorMessage(e, "Não foi possível confirmar o carro."));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title lead="Confirme" highlight="seu veículo" />
      <VehicleImage vehicle={v} height={150} />
      <Card style={{ gap: 16 }}>
        <SpecList vehicle={v} />
        {v.missing ? (
          <View style={styles.warning} accessibilityRole="alert">
            <MaterialCommunityIcons name="alert-outline" size={20} color={colors.warning} />
            <Text style={{ flex: 1, color: colors.foreground, fontSize: 14 }}>
              <Text style={{ color: colors.warning, fontWeight: "700" }}>Faltam dados: {v.missing}. </Text>
              Sem eles, capacidades e especificações podem não corresponder ao seu carro. Você pode
              completar agora ou depois.
            </Text>
          </View>
        ) : (
          <View style={styles.ok}>
            <MaterialCommunityIcons name="information-outline" size={18} color={colors.accent} />
            <Text style={text.muted}>Confira os dados antes de continuar</Text>
          </View>
        )}
      </Card>
      {confirmError ? <ErrorBox message={confirmError} /> : null}
      <Button label="Confirmar veículo" icon="arrow-right" onPress={confirm} loading={busy} />
      <Button
        label={v.missing ? "Completar dados" : "Editar dados"}
        variant="secondary"
        disabled={busy}
        onPress={() => router.push({ pathname: "/veiculo/[id]/editar", params: { id: v.id } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  warning: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(240,166,74,0.5)",
    backgroundColor: colors.warningSoft,
  },
  ok: { flexDirection: "row", alignItems: "center", gap: 8 },
});
