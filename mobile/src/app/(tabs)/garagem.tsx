import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button, Card, ErrorBox, Loading, StatusBadge, Title, text } from "@/components/ui";
import { VehicleImage } from "@/components/vehicle";
import { api, type VehicleSummary } from "@/lib/api";
import { errorMessage, useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Garagem (espelho de app/(app)/garagem/page.tsx): os carros da conta, com
// o status de cada um ou "Confirmar dados" e a marca "Selecionado". Tocar
// seleciona o carro e abre o mapa (ou a confirmação, se ainda não conferido).
export default function Garagem() {
  const loader = useCallback(() => api.vehicles(), []);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar seus carros.");
  const [refreshing, setRefreshing] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);
  const add = () => router.push("/veiculo/novo");

  const open = async (v: VehicleSummary) => {
    setSelectError(null);
    setOpening(v.id);
    try {
      const { confirmed } = await api.selectVehicle(v.id);
      router.push({
        pathname: confirmed ? "/veiculo/[id]/mapa" : "/veiculo/[id]/confirmar",
        params: { id: v.id },
      });
    } catch (e) {
      setSelectError(errorMessage(e, "Não foi possível abrir o carro."));
    } finally {
      setOpening(null);
    }
  };

  const empty = data?.vehicles.length === 0;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={add}
              accessibilityRole="button"
              accessibilityLabel="Adicionar carro"
              hitSlop={10}
              style={styles.headerAdd}
            >
              <MaterialCommunityIcons name="plus" size={20} color={colors.accentForeground} />
              <Text style={{ color: colors.accentForeground, fontWeight: "800" }}>Adicionar</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
          />
        }
      >
        <Title lead="Minha" highlight="garagem" sub="Escolha o carro que você quer cuidar agora." />
        {!empty ? (
          <Button label="Adicionar carro" icon="plus" onPress={add} />
        ) : null}
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}
        {selectError ? <ErrorBox message={selectError} /> : null}
        {!data && !error ? <Loading /> : null}
        {empty ? (
          <Card style={{ gap: 12 }}>
            <Text style={text.strong}>Nenhum carro ainda</Text>
            <Text style={text.muted}>
              Cadastre pela placa e veja onde vai cada fluido no seu motor.
            </Text>
            <Button label="Cadastrar meu carro" icon="plus" onPress={add} />
          </Card>
        ) : null}
        {data?.vehicles.map((v) => {
          const selected = data.selectedId === v.id;
          return (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              disabled={opening != null}
              onPress={() => open(v)}
              style={({ pressed }) => [
                styles.car,
                (pressed || selected) && { borderColor: colors.accent },
                opening === v.id && { opacity: 0.6 },
              ]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                {selected ? (
                  <View style={styles.selected}>
                    <MaterialCommunityIcons name="check-circle" size={14} color={colors.accent} />
                    <Text style={{ color: colors.accent, fontSize: 12, fontWeight: "700" }}>
                      Selecionado
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.carTitle}>{v.title}</Text>
                <Text style={text.muted}>
                  {[v.engineLabel || "Motorização não informada", v.plate].filter(Boolean).join(" · ")}
                </Text>
                {v.confirmed ? (
                  <StatusBadge status={v.summary.status} label={v.summary.label} />
                ) : (
                  <StatusBadge status="verificar" label="Confirmar dados" />
                )}
              </View>
              <View style={{ width: "40%" }}>
                <VehicleImage vehicle={v} height={80} />
              </View>
              <MaterialCommunityIcons name="chevron-right" size={26} color={colors.accent} />
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  headerAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginRight: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.accent,
  },
  car: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  carTitle: { color: colors.foregroundStrong, fontSize: 19, fontWeight: "800" },
  selected: { flexDirection: "row", alignItems: "center", gap: 4 },
});
