import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Logo } from "@/components/brand";
import { Button, Card, ErrorBox, FluidIcon, Loading, Screen, StatusBadge, text } from "@/components/ui";
import { VehicleImage, WarningLink } from "@/components/vehicle";
import { api, type Home } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Início — "Como está o seu carro?" (espelho de app/(app)/inicio/page.tsx):
// carro selecionado, aviso de confirmação, status de óleo, freio e
// arrefecimento, "Continue aprendendo" (em breve) e "Cadastrar outro carro".
export default function Inicio() {
  const loader = useCallback(() => api.home(), []);
  const { data, error, reload } = useLoad<Home>(loader, "Não foi possível carregar o início.");

  return (
    <Screen edges={["top"]}>
      <Logo tagline="Cuide bem do seu carro" />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (data.vehicle ? <WithVehicle home={data} /> : <NoVehicle />) : null}
    </Screen>
  );
}

function NoVehicle() {
  return (
    <Card style={{ gap: 12, alignItems: "center", padding: 24 }}>
      <Text style={[text.h2, { fontSize: 24, textAlign: "center" }]}>
        Comece pelo seu <Text style={{ color: colors.accent }}>carro</Text>
      </Text>
      <Text style={[text.muted, { textAlign: "center" }]}>
        Com marca, modelo, ano e versão, mostramos onde fica cada fluido e como conferir o nível do
        jeito certo para o seu carro.
      </Text>
      <View style={{ alignSelf: "stretch" }}>
        <Button label="Cadastrar meu carro" icon="plus" onPress={() => router.push("/veiculo/novo")} />
      </View>
    </Card>
  );
}

function WithVehicle({ home }: { home: Home }) {
  const v = home.vehicle!;
  const openCar = () =>
    router.push({
      pathname: v.confirmed ? "/veiculo/[id]/mapa" : "/veiculo/[id]/confirmar",
      params: { id: v.id },
    });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={openCar}
        style={({ pressed }) => [styles.car, pressed && { borderColor: colors.accent }]}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.carTitle}>{v.title}</Text>
          <Text style={text.muted}>{v.engineLabel || "Motorização não informada"}</Text>
        </View>
        <View style={{ width: "52%" }}>
          <VehicleImage vehicle={v} height={96} />
        </View>
        <MaterialCommunityIcons name="chevron-right" size={28} color={colors.accent} />
      </Pressable>

      {!v.confirmed ? (
        <WarningLink
          title="Confirme os dados do carro"
          detail="antes de ver as instruções técnicas."
          onPress={() => router.push({ pathname: "/veiculo/[id]/confirmar", params: { id: v.id } })}
        />
      ) : null}

      <View style={styles.sectionHead}>
        <Text style={text.h2}>Como está o seu carro?</Text>
        {home.dashboardLinks ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: "/veiculo/[id]/status", params: { id: v.id } })}
            hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center" }}
          >
            <Text style={{ color: colors.accent, fontWeight: "700" }}>Ver status</Text>
            <MaterialCommunityIcons name="chevron-right" size={18} color={colors.accent} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {home.dashboard.map((f) => (
          <Pressable
            key={f.code}
            disabled={!home.dashboardLinks}
            accessibilityRole={home.dashboardLinks ? "button" : undefined}
            onPress={() =>
              router.push({ pathname: "/veiculo/[id]/fluido/[code]", params: { id: v.id, code: f.code } })
            }
            style={({ pressed }) => [styles.fluid, pressed && { borderColor: colors.accent }]}
          >
            <FluidIcon code={f.code} size={34} />
            <Text style={styles.fluidLabel}>{f.label}</Text>
            <StatusBadge status={f.status} label={f.statusLabel} />
          </Pressable>
        ))}
      </View>

      <Text style={text.h2}>Continue aprendendo</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {home.learn.map((c) => (
          <View key={c.title} style={styles.learn}>
            <Image source={{ uri: c.image }} style={{ width: "100%", aspectRatio: 2 }} contentFit="cover" />
            {/* Conteúdo da área Aprender chega na fase 4 (como no site). */}
            <View style={styles.soon}>
              <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: "700" }}>Em breve</Text>
            </View>
            <Text style={[text.body, { padding: 10, fontWeight: "600", fontSize: 14 }]}>{c.title}</Text>
          </View>
        ))}
      </View>

      <Button label="Cadastrar outro carro" icon="plus" onPress={() => router.push("/veiculo/novo")} />
    </>
  );
}

const styles = StyleSheet.create({
  car: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 18,
    paddingRight: 8,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
    overflow: "hidden",
  },
  carTitle: { color: colors.foregroundStrong, fontSize: 22, fontWeight: "800", lineHeight: 26 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  fluid: {
    flex: 1,
    gap: 10,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  fluidLabel: { color: colors.foregroundStrong, fontSize: 14, fontWeight: "600", minHeight: 36 },
  learn: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
    overflow: "hidden",
  },
  soon: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.5)",
    backgroundColor: "rgba(11,10,9,0.85)",
  },
});
