import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { Button, Card, ErrorBox, Loading, Screen, Title } from "@/components/ui";
import { SpecList, VehicleContextBar, VehicleImage } from "@/components/vehicle";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Resumo do carro (espelho de /veiculos/[id]): atalhos para o mapa e o
// status, os dados conferidos e "Editar dados". Carro não confirmado vai
// primeiro para a confirmação, como no site.
export default function Veiculo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o carro.");

  if (error) {
    return (
      <Screen>
        <ErrorBox message={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) return <Loading />;
  const v = data.vehicle;
  if (!v.confirmed) return <Redirect href={{ pathname: "/veiculo/[id]/confirmar", params: { id } }} />;

  return (
    <Screen>
      <Title lead={v.title} />
      <VehicleContextBar vehicle={v} />
      <VehicleImage vehicle={v} height={150} />
      <Shortcut
        icon="map-outline"
        label="Mapa de fluidos"
        onPress={() => router.push({ pathname: "/veiculo/[id]/mapa", params: { id } })}
      />
      <Shortcut
        icon="pulse"
        label="Status dos fluidos"
        onPress={() => router.push({ pathname: "/veiculo/[id]/status", params: { id } })}
      />
      <Card>
        <SpecList vehicle={v} />
      </Card>
      <Button
        label="Editar dados"
        icon="pencil-outline"
        variant="secondary"
        onPress={() => router.push({ pathname: "/veiculo/[id]/editar", params: { id } })}
      />
    </Screen>
  );
}

function Shortcut({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [styles.shortcut, pressed && { borderColor: colors.accent }]}
    >
      <MaterialCommunityIcons name={icon} size={26} color={colors.accent} />
      <Text style={styles.shortcutText}>{label}</Text>
      <MaterialCommunityIcons name="chevron-right" size={24} color={colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  shortcutText: { flex: 1, color: colors.foregroundStrong, fontSize: 17, fontWeight: "700" },
});
