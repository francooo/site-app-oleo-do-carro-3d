import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Bay3D } from "@/components/bay-3d";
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
import { VehicleContextBar } from "@/components/vehicle";
import { api, type FluidCode } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Mapa de fluidos (espelho de /veiculos/[id]/mapa e engine-bay-diagram.tsx):
// "Motor em 3D" e "Foto real"/"Planta do cofre", painel do ponto tocado,
// estados vazios e a lista de fluidos (alternativa em texto ao mapa).
export default function Mapa() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o mapa.");
  const [selected, setSelected] = useState<FluidCode | null>(null);
  const [view, setView] = useState<"3d" | "flat">("3d");
  const [glFailed, setGlFailed] = useState(false);
  // Curadoria automática em andamento: recarrega a cada 15 s (até 10 min)
  // para a tela trocar sozinha quando os dados forem publicados.
  const building = !!data && !data.hasSheet && data.autoCuration === "building";
  useEffect(() => {
    if (!building) return;
    const started = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - started > 10 * 60_000) clearInterval(timer);
      else reload();
    }, 15_000);
    return () => clearInterval(timer);
  }, [building, reload]);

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

  const v = data.vehicle;
  const map = data.map;
  const show3D = Boolean(data.scene) && !glFailed && view === "3d";
  const fluid = data.fluids.find((f) => f.code === selected) ?? null;
  const pointFluids = (map?.hotspots ?? [])
    .map((h) => data.fluids.find((f) => f.code === h.code))
    .filter((f) => f != null);
  const open = (code: FluidCode) =>
    router.push({ pathname: "/veiculo/[id]/fluido/[code]", params: { id, code } });

  return (
    <Screen>
      <Title lead="Mapa de" highlight="fluidos" sub="Identifique os pontos e cuide do seu carro" />
      <VehicleContextBar vehicle={v} />
      {data.source ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <MaterialCommunityIcons name="information-outline" size={16} color={colors.accent} />
          <Text style={[text.muted, { flex: 1, fontSize: 13 }]}>
            Dados do {data.source}. Na dúvida, confira no manual do seu carro.
          </Text>
        </View>
      ) : null}

      {map ? (
        <View style={{ gap: 10 }}>
          {data.scene && !glFailed ? (
            <View style={styles.tabs}>
              <Tab icon="cube-outline" label="Motor em 3D" active={view === "3d"} onPress={() => setView("3d")} />
              <Tab
                icon={map.kind === "photo" ? "camera-outline" : "view-grid-outline"}
                label={map.kind === "photo" ? "Foto real" : "Planta do cofre"}
                active={view === "flat"}
                onPress={() => setView("flat")}
              />
            </View>
          ) : null}
          {show3D ? (
            <View style={styles.frame3d}>
              <Bay3D
                scene={data.scene!}
                fluids={pointFluids.map((f) => ({ code: f.code, label: f.label }))}
                selected={selected}
                onSelect={setSelected}
                onUnavailable={() => setGlFailed(true)}
              />
            </View>
          ) : (
            <BayMapView map={map} fluids={data.fluids} selected={selected} onSelect={setSelected} />
          )}
          {show3D ? (
            <Text style={[text.muted, { fontSize: 12, textAlign: "center" }]}>{data.scene!.caption}</Text>
          ) : (
            <MapCaption kind={map.kind} />
          )}
          {/* Atalhos: os mesmos pontos em botões (como abaixo do mapa no site). */}
          <View style={styles.shortcuts}>
            {pointFluids.map((f) => (
              <Pressable
                key={f.code}
                onPress={() => setSelected(selected === f.code ? null : f.code)}
                style={[styles.shortcut, selected === f.code && styles.shortcutActive]}
              >
                <FluidIcon code={f.code} size={16} color={selected === f.code ? colors.accentForeground : colors.accent} />
                <Text style={{ color: selected === f.code ? colors.accentForeground : colors.foreground, fontSize: 13, fontWeight: "600" }}>
                  {f.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <Card style={{ gap: 6, borderColor: "rgba(196,122,44,0.4)" }}>
          <Text style={text.strong} accessibilityLiveRegion="polite">
            {data.hasSheet
              ? "O mapa do cofre deste carro está sendo montado"
              : building
                ? `Estamos montando os dados do seu ${v.make} ${v.model}`
                : "Ainda não temos os dados deste carro"}
          </Text>
          <Text style={text.muted}>
            {data.hasSheet
              ? `A ficha já está pronta: abra cada fluido abaixo para ver qual usar, quanto cabe, quando trocar e como verificar no seu ${v.model}.`
              : building
                ? "Estamos lendo o manual do proprietário para trazer os fluidos e o mapa do cofre. Isso leva alguns minutos e esta tela atualiza sozinha."
                : `Ainda não encontramos o manual do seu ${v.make} ${v.model}. Enquanto isso, os guias abaixo valem para qualquer carro — confira sempre o manual do seu.`}
          </Text>
        </Card>
      )}

      {fluid ? (
        <Card style={{ gap: 10, borderColor: colors.accent }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <FluidIcon code={fluid.code} size={28} />
            <Text style={[text.h2, { flex: 1 }]}>{fluid.label}</Text>
            <Pressable onPress={() => setSelected(null)} hitSlop={10} accessibilityLabel="Fechar">
              <MaterialCommunityIcons name="close" size={22} color={colors.foregroundMuted} />
            </Pressable>
          </View>
          <Text style={text.muted}>{fluid.description}</Text>
          <StatusBadge status={fluid.status.status} label={fluid.status.label} />
          {fluid.specification ? <Fact label="Qual usar" value={fluid.specification} /> : null}
          {fluid.capacity ? <Fact label="Quanto cabe" value={fluid.capacity.value} /> : null}
          <Fact label="Como verificar" value={fluid.content.howToCheck} />
          <Button label="Ver detalhes" icon="arrow-right" onPress={() => open(fluid.code)} />
          <Button label="Ver garagem" variant="secondary" onPress={() => router.navigate("/garagem")} />
        </Card>
      ) : map ? (
        <Text style={[text.muted, { textAlign: "center" }]}>Toque num ponto para ver o fluido.</Text>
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

function Tab({
  icon,
  label,
  active,
  onPress,
}: {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && { backgroundColor: colors.accent }]}
    >
      <MaterialCommunityIcons name={icon} size={18} color={active ? colors.accentForeground : colors.foregroundMuted} />
      <Text style={{ color: active ? colors.accentForeground : colors.foreground, fontWeight: "700", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLowest,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    borderRadius: 999,
  },
  frame3d: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLowest,
  },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.6)",
  },
  shortcutActive: { backgroundColor: colors.accent, borderColor: colors.accent },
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
