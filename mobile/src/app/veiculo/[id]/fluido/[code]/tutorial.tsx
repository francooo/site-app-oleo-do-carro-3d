import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button, Card, ErrorBox, Loading, Screen, Title, text } from "@/components/ui";
import { VehicleContextBar } from "@/components/vehicle";
import { api, type CheckResult } from "@/lib/api";
import { errorMessage, useLoad } from "@/lib/use-load";
import { colors, radius } from "@/theme";

// Tutorial passo a passo (espelho de /fluidos/[tipo]/tutorial?passo=N): um
// passo por tela, com contador, pontos e alerta. O último passo é
// "Registrar verificação", que atualiza o status e abre a tela de status.

const ALERT_ICON: Record<string, ComponentProps<typeof MaterialCommunityIcons>["name"]> = {
  hot: "thermometer",
  level: "ruler",
  warning: "alert-outline",
  pro: "wrench-outline",
};

const RESULTS: { value: CheckResult; label: string; icon: ComponentProps<typeof MaterialCommunityIcons>["name"]; tone: string }[] = [
  { value: "ok", label: "Nível certo", icon: "check-circle-outline", tone: colors.success },
  { value: "baixo_completei", label: "Estava baixo e completei", icon: "water-plus-outline", tone: colors.warning },
  { value: "baixo_nao_completei", label: "Está baixo e não completei", icon: "alert-circle-outline", tone: colors.error },
];

export default function Tutorial() {
  const { id, code, passo } = useLocalSearchParams<{ id: string; code: string; passo?: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o tutorial.");
  const [current, setCurrent] = useState(() => Math.max(Number(passo) || 1, 1) - 1);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [km, setKm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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
  const f = data.fluids.find((x) => x.code === code);
  if (!f) {
    return (
      <Screen>
        <ErrorBox message="Fluido não encontrado." />
      </Screen>
    );
  }

  const { steps } = f.content;
  // 1..N = passos; N+1 = registrar.
  const total = steps.length + 1;
  const index = Math.min(current, steps.length);
  const isRegister = index === steps.length;
  const step = steps[index];
  const kmValue = km ?? (data.vehicle.currentKm != null ? String(data.vehicle.currentKm) : "");

  const register = async () => {
    if (!result) return;
    setSaveError(null);
    setSaving(true);
    try {
      await api.registerCheck(id, { fluid: f.code, result, km: kmValue || undefined });
      router.replace({ pathname: "/veiculo/[id]/status", params: { id, registrado: f.code } });
    } catch (e) {
      setSaveError(errorMessage(e, "Não foi possível registrar."));
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Title lead={f.content.tutorialTitle.lead} highlight={f.content.tutorialTitle.highlight} />
      <VehicleContextBar vehicle={data.vehicle} />

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <Image
          source={{ uri: isRegister ? f.content.image : step!.image }}
          style={{ width: "100%", aspectRatio: 1000 / 600 }}
          contentFit="cover"
        />
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {index + 1}/{total}
          </Text>
        </View>
        {step?.alert ? (
          <View style={styles.alert}>
            <MaterialCommunityIcons name={ALERT_ICON[step.alert.icon] ?? "alert-outline"} size={18} color={colors.accent} />
            <Text style={{ color: colors.foreground, fontSize: 13, flexShrink: 1 }}>{step.alert.text}</Text>
          </View>
        ) : null}
      </Card>

      <View style={styles.dots}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      {isRegister ? (
        <Card style={{ gap: 12 }}>
          <Text style={text.h2}>Como estava o nível?</Text>
          {RESULTS.map((r) => {
            const active = result === r.value;
            return (
              <Pressable
                key={r.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setResult(r.value)}
                style={[styles.choice, active && { borderColor: colors.accent, backgroundColor: colors.warningSoft }]}
              >
                <MaterialCommunityIcons name={r.icon} size={22} color={r.tone} />
                <Text style={[text.body, { flex: 1 }]}>{r.label}</Text>
                <MaterialCommunityIcons
                  name={active ? "radiobox-marked" : "radiobox-blank"}
                  size={20}
                  color={active ? colors.accent : colors.foregroundMuted}
                />
              </Pressable>
            );
          })}
          <Text style={text.label}>QUILOMETRAGEM AGORA (OPCIONAL)</Text>
          <TextInput
            value={kmValue}
            onChangeText={(v) => setKm(v.replace(/\D/g, ""))}
            keyboardType="number-pad"
            placeholder="Ex.: 85000"
            placeholderTextColor={colors.foregroundMuted}
            style={styles.input}
          />
          {saveError ? <Text style={{ color: colors.error }}>{saveError}</Text> : null}
          <Button
            label={saving ? "Registrando…" : "Registrar verificação"}
            icon="check"
            onPress={register}
            loading={saving}
            disabled={!result}
          />
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={styles.stepNumber}>
              <Text style={{ color: colors.accentForeground, fontWeight: "800" }}>{index + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={text.h2}>{step!.title}</Text>
              {step!.detail ? <Text style={text.body}>{step!.detail}</Text> : null}
            </View>
          </View>
          <Button
            label={index === steps.length - 1 ? "Registrar verificação" : "Próximo passo"}
            icon="arrow-right"
            onPress={() => setCurrent(index + 1)}
          />
        </>
      )}
      {index > 0 ? (
        <Button label="Passo anterior" variant="secondary" onPress={() => setCurrent(index - 1)} />
      ) : null}
      <Pressable onPress={() => router.back()} style={{ alignItems: "center", paddingVertical: 8 }}>
        <Text style={{ color: colors.foregroundMuted, fontWeight: "600" }}>Sair do tutorial</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  counter: {
    position: "absolute",
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(11,10,9,0.85)",
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.6)",
  },
  counterText: { color: colors.foregroundStrong, fontWeight: "700", fontSize: 12 },
  alert: {
    position: "absolute",
    right: 12,
    bottom: 12,
    maxWidth: "70%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.6)",
    backgroundColor: "rgba(11,10,9,0.9)",
  },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.surfaceVariant },
  dotActive: { width: 22, backgroundColor: colors.accent },
  stepNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    minHeight: 50,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLowest,
    color: colors.foregroundStrong,
    fontSize: 16,
    paddingHorizontal: 14,
  },
});
