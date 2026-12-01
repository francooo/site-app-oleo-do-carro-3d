import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BayMapView, MapCaption } from "@/components/bay-map";
import {
  Button,
  Card,
  ErrorBox,
  Fact,
  FluidIcon,
  Loading,
  Screen,
  StatusBadge,
  Title,
  text,
} from "@/components/ui";
import { ApiError, api, type FluidCode, type VehicleDetail } from "@/lib/api";
import { colors } from "@/theme";

// Mapa de fluidos do carro: planta/foto do cofre com os pontos, painel do
// fluido escolhido e a lista (alternativa em texto ao mapa).
export default function Veiculo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<VehicleDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<FluidCode | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await api.vehicle(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível carregar o carro.");
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (error) {
    return (
      <Screen>
        <ErrorBox message={error} onRetry={load} />
      </Screen>
    );
  }
  if (!data) return <Loading />;

  const fluid = data.fluids.find((f) => f.code === selected) ?? null;
  const open = (code: FluidCode) =>
    router.push({ pathname: "/veiculo/[id]/fluido/[code]", params: { id, code } });

  return (
    <Screen>
      <Title lead={data.vehicle.title} sub={[data.vehicle.engineLabel, data.vehicle.plate].filter(Boolean).join(" · ")} />
      {data.source ? (
        <Text style={[text.muted, { fontSize: 13 }]}>
          Dados do {data.source}. Na dúvida, confira no manual do seu carro.
        </Text>
      ) : null}

      {data.map ? (
        <View style={{ gap: 8 }}>
          <BayMapView map={data.map} fluids={data.fluids} selected={selected} onSelect={setSelected} />
          <MapCaption kind={data.map.kind} />
        </View>
      ) : (
        <Card style={{ gap: 6 }}>
          <Text style={text.strong}>
            {data.vehicle.hasCatalog
              ? "O mapa do cofre deste carro está sendo montado"
              : "Ainda não temos os dados deste carro"}
          </Text>
          <Text style={text.muted}>
            {data.vehicle.hasCatalog
              ? "A ficha já está pronta: abra cada fluido abaixo."
              : "Ele entrou na nossa fila de curadoria. Enquanto isso, os guias abaixo valem para qualquer carro — confira sempre o manual do seu."}
          </Text>
        </Card>
      )}

      {fluid ? (
        <Card style={{ gap: 10, borderColor: colors.accent }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <FluidIcon code={fluid.code} size={28} />
            <Text style={[text.h2, { flex: 1 }]}>{fluid.label}</Text>
            <StatusBadge status={fluid.status.status} label={fluid.status.label} />
          </View>
          {fluid.specification ? <Fact label="Qual usar" value={fluid.specification} /> : null}
          {fluid.capacity ? <Fact label="Quanto cabe" value={fluid.capacity.value} /> : null}
          <Fact label="Como verificar" value={fluid.content.howToCheck} />
          <Button label="Ver instruções" icon="arrow-right" onPress={() => open(fluid.code)} />
        </Card>
      ) : data.map ? (
        <Text style={[text.muted, { textAlign: "center" }]}>Toque num ponto âmbar para ver o fluido.</Text>
      ) : null}

      <Text style={text.h2}>Fluidos do seu carro</Text>
      {data.fluids.map((f) => (
        <Pressable
          key={f.code}
          accessibilityRole="button"
          onPress={() => open(f.code)}
          style={({ pressed }) => [styles.row, pressed && { borderColor: colors.accent }]}
        >
          <FluidIcon code={f.code} size={30} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={text.strong}>{f.label}</Text>
            <Text style={[text.muted, { fontSize: 13 }]} numberOfLines={1}>
              {f.content.howToCheck}
            </Text>
            <StatusBadge status={f.status.status} label={f.status.label} />
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.accent} />
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
});
