import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, ErrorBox, FluidIcon, Loading, Screen, StatusBadge, Title, text } from "@/components/ui";
import { VehicleContextBar } from "@/components/vehicle";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Status dos fluidos (espelho de /veiculos/[id]/status). O status vem dos
// registros — não há edição "na mão": "Atualizar status" leva a registrar a
// verificação do fluido escolhido (último passo do tutorial).

// Mesmo valor de DEFAULT_CHECK_INTERVAL_DAYS (lib/domain/fluid-status.ts).
const CHECK_INTERVAL_DAYS = 30;

export default function Status() {
  const { id, registrado } = useLocalSearchParams<{ id: string; registrado?: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o status.");
  const [choosing, setChoosing] = useState(false);

  if (error) {
    return (
      <Screen>
        <ErrorBox message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) return <Loading />;
  if (!data.vehicle.confirmed) {
    return <Redirect href={{ pathname: "/veiculo/[id]/confirmar", params: { id } }} />;
  }
  const saved = data.fluids.find((f) => f.code === registrado);

  return (
    <Screen>
      <Title lead="Status dos" highlight="fluidos" />
      <VehicleContextBar vehicle={data.vehicle} />
      {saved ? (
        <View style={styles.success} accessibilityRole="alert">
          <MaterialCommunityIcons name="check-circle-outline" size={20} color={colors.success} />
          <Text style={{ color: colors.foreground, flex: 1 }}>
            Verificação de {saved.label.toLowerCase()} registrada.
          </Text>
        </View>
      ) : null}

      <View style={styles.grid}>
        {data.fluids.map((f) => (
          <Pressable
            key={f.code}
            accessibilityRole="link"
            onPress={() =>
              router.push({ pathname: "/veiculo/[id]/fluido/[code]", params: { id, code: f.code } })
            }
            style={({ pressed }) => [styles.card, pressed && { borderColor: colors.accent }]}
          >
            <Image source={{ uri: f.content.image }} style={{ width: "100%", aspectRatio: 394 / 220 }} contentFit="cover" />
            <View style={{ padding: 10, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <FluidIcon code={f.code} size={18} />
                <Text style={styles.label} numberOfLines={2}>
                  {f.label}
                </Text>
              </View>
              <StatusBadge status={f.status.status} label={f.status.label} />
              {f.status.reason ? (
                <Text style={[text.muted, { fontSize: 12, lineHeight: 16 }]}>{f.status.reason}</Text>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={14} color={colors.foregroundMuted} />
                <Text style={[text.muted, { fontSize: 12 }]}>
                  {f.status.lastCheckAt ? formatDate(f.status.lastCheckAt) : "--/--/----"}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>

      <Text style={[text.muted, { fontSize: 13 }]}>
        Sugestão do app: conferir os níveis a cada {CHECK_INTERVAL_DAYS} dias, além do que o manual
        do seu carro pede.
      </Text>

      {choosing ? (
        <Card style={{ gap: 10 }}>
          <Text style={text.h2}>Qual fluido você verificou?</Text>
          {data.fluids.map((f) => (
            <Pressable
              key={f.code}
              onPress={() =>
                router.push({
                  pathname: "/veiculo/[id]/fluido/[code]/tutorial",
                  params: { id, code: f.code, passo: String(f.content.steps.length + 1) },
                })
              }
              style={({ pressed }) => [styles.option, pressed && { borderColor: colors.accent }]}
            >
              <FluidIcon code={f.code} size={24} />
              <Text style={[text.strong, { flex: 1 }]}>{f.label}</Text>
              <MaterialCommunityIcons name="chevron-right" size={22} color={colors.accent} />
            </Pressable>
          ))}
        </Card>
      ) : (
        <Button label="Atualizar status" icon="refresh" onPress={() => setChoosing(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  success: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.5)",
    backgroundColor: colors.successSoft,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  card: {
    width: "48.5%",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
    overflow: "hidden",
  },
  label: { flex: 1, color: colors.foregroundStrong, fontWeight: "700", fontSize: 14 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
