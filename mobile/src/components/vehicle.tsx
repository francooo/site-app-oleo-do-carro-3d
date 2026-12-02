import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { VehicleSummary } from "@/lib/api";
import { colors, radius } from "@/theme";

import { text } from "./ui";

// Espelhos de components/vehicle/* do site: imagem do carro, barra "Você está
// vendo", lista "ícone + valor" e a opção de escolha dos formulários.

type Icon = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Render curado do modelo; sem render, ilustração neutra (nunca outro carro). */
export function VehicleImage({
  vehicle,
  height = 110,
}: {
  vehicle: Pick<VehicleSummary, "image">;
  height?: number;
}) {
  if (!vehicle.image) {
    return (
      <View style={[styles.imageFallback, { height }]} accessibilityElementsHidden>
        <MaterialCommunityIcons name="car-side" size={height * 0.55} color="rgba(196,122,44,0.7)" />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: vehicle.image.src }}
      style={{ width: "100%", height }}
      contentFit="contain"
      accessibilityIgnoresInvertColors
    />
  );
}

/** "Você está vendo: Fiat Uno 2016 · 1.0 Flex" + Trocar (UX §5 do site). */
export function VehicleContextBar({ vehicle }: { vehicle: VehicleSummary }) {
  return (
    <View style={styles.context}>
      <MaterialCommunityIcons name="car" size={20} color={colors.accent} />
      <Text style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>
        <Text style={{ color: colors.foregroundMuted }}>Você está vendo: </Text>
        <Text style={{ color: colors.foregroundStrong, fontWeight: "700" }}>{vehicle.title}</Text>
        {vehicle.engineLabel ? (
          <Text style={{ color: colors.foregroundMuted }}> · {vehicle.engineLabel}</Text>
        ) : null}
      </Text>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.navigate("/garagem")}
        hitSlop={8}
        style={styles.switch}
      >
        <MaterialCommunityIcons name="swap-horizontal" size={16} color={colors.accent} />
        <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 14 }}>Trocar</Text>
      </Pressable>
    </View>
  );
}

const km = new Intl.NumberFormat("pt-BR");

/** Lista "ícone + valor" (tela "Confirme seu veículo"); campo vazio em âmbar. */
export function SpecList({
  vehicle,
  hide = [],
}: {
  vehicle: VehicleSummary;
  hide?: readonly string[];
}) {
  const missing = (label: string) => <Text style={{ color: colors.warning }}>{label}</Text>;
  const rows: { key: string; icon: Icon; label: string; value: ReactNode }[] = [
    { key: "model", icon: "car", label: "Carro", value: `${vehicle.make} ${vehicle.model}` },
    { key: "year", icon: "calendar", label: "Ano", value: String(vehicle.year) },
    {
      key: "version",
      icon: "layers-outline",
      label: "Versão",
      value: vehicle.version ?? missing("Versão não informada"),
    },
    {
      key: "engine",
      icon: "engine-outline",
      label: "Motorização",
      value: vehicle.engineDisplacement ?? missing("Motorização não informada"),
    },
    {
      key: "fuel",
      icon: "gas-station-outline",
      label: "Combustível",
      value: vehicle.fuelLabel ?? missing("Combustível não informado"),
    },
    {
      key: "ac",
      icon: "snowflake",
      label: "Ar-condicionado",
      value:
        vehicle.hasAirConditioning == null
          ? "Não informado"
          : vehicle.hasAirConditioning
            ? "Sim"
            : "Não",
    },
    {
      key: "km",
      icon: "speedometer",
      label: "Quilometragem",
      value: vehicle.currentKm != null ? `${km.format(vehicle.currentKm)} km` : "Não informada",
    },
    { key: "plate", icon: "card-text-outline", label: "Placa", value: vehicle.plate ?? "Não informada" },
  ];
  return (
    <View style={{ gap: 12 }}>
      {rows
        .filter((r) => !hide.includes(r.key))
        .map((r) => (
          <View key={r.key} style={styles.specRow}>
            <View style={styles.specIcon}>
              <MaterialCommunityIcons name={r.icon} size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={text.label}>{r.label.toUpperCase()}</Text>
              <Text style={[text.body, { fontWeight: "600" }]}>{r.value}</Text>
            </View>
          </View>
        ))}
    </View>
  );
}

/** Opção de escolha única (radio) dos formulários. */
export function Choice({
  label,
  active,
  onPress,
  grow = false,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  grow?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[
        styles.choice,
        grow && { flex: 1 },
        active && { borderColor: colors.accent, backgroundColor: colors.warningSoft },
      ]}
    >
      <MaterialCommunityIcons
        name={active ? "radiobox-marked" : "radiobox-blank"}
        size={20}
        color={active ? colors.accent : colors.foregroundMuted}
      />
      <Text style={{ flex: 1, color: active ? colors.accent : colors.foreground, fontWeight: "600" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Aviso âmbar com ação (ex.: "Confirme os dados do carro"). */
export function WarningLink({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "link" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={styles.warning}
    >
      <MaterialCommunityIcons name="alert-outline" size={20} color={colors.warning} />
      <Text style={{ flex: 1, fontSize: 14 }}>
        <Text style={{ color: colors.warning, fontWeight: "700" }}>{title} </Text>
        <Text style={{ color: colors.foreground }}>{detail}</Text>
      </Text>
      {onPress ? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.warning} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  imageFallback: { width: "100%", alignItems: "center", justifyContent: "center" },
  context: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.4)",
    backgroundColor: "rgba(11,10,9,0.7)",
  },
  switch: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 40 },
  specRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  specIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  warning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(240,166,74,0.5)",
    backgroundColor: colors.warningSoft,
  },
});
