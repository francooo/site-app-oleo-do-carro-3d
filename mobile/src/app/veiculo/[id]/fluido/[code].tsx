import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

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
import { ApiError, api, type CheckResult, type FluidDetail } from "@/lib/api";
import { colors, radius } from "@/theme";

// Ficha de um fluido: o que usar, quanto cabe, quando trocar, o tutorial
// passo a passo e "Registrar verificação" (atualiza o status do carro).

const RESULTS: { value: CheckResult; label: string }[] = [
  { value: "ok", label: "Nível certo" },
  { value: "baixo_completei", label: "Estava baixo e completei" },
  { value: "baixo_nao_completei", label: "Está baixo e não completei" },
];

const ALERT_ICON = { hot: "fire", level: "car-side", warning: "alert", pro: "account-wrench" } as const;

export default function Fluido() {
  const { id, code } = useLocalSearchParams<{ id: string; code: string }>();
  const [fluid, setFluid] = useState<FluidDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [km, setKm] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const d = await api.vehicle(id);
      setFluid(d.fluids.find((f) => f.code === code) ?? null);
      if (!d.fluids.some((f) => f.code === code)) setError("Fluido não encontrado.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível carregar o fluido.");
    }
  }, [id, code]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const register = async () => {
    if (!fluid || !result) return;
    setSaving(true);
    setSaved(null);
    try {
      await api.registerCheck(id, { fluid: fluid.code, result, km: km || undefined });
      setSaved("Verificação registrada. O status do carro foi atualizado.");
      setResult(null);
      setKm("");
      await load();
    } catch (e) {
      setSaved(e instanceof ApiError ? e.message : "Não foi possível registrar.");
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <Screen>
        <ErrorBox message={error} onRetry={load} />
      </Screen>
    );
  }
  if (!fluid) return <Loading />;

  const c = fluid.content;
  return (
    <Screen>
      <Stack.Screen options={{ title: fluid.label }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={styles.iconTile}>
          <FluidIcon code={fluid.code} size={32} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={text.h2}>{fluid.label}</Text>
          <Text style={text.muted}>{fluid.description}</Text>
        </View>
      </View>
      <StatusBadge status={fluid.status.status} label={fluid.status.reason ?? fluid.status.label} />

      <Card style={{ gap: 12 }}>
        {fluid.specification ? (
          <Fact label="Qual usar" value={fluid.specification} />
        ) : (
          <Fact
            label="Qual usar"
            value="Ainda não temos a ficha deste motor. Use o fluido indicado no manual do seu carro."
          />
        )}
        {fluid.capacity ? <Fact label="Quanto cabe" value={fluid.capacity.value} note={fluid.capacity.note} /> : null}
        {fluid.changeInterval ? <Fact label="Quando trocar" value={fluid.changeInterval} /> : null}
        {fluid.sourceNotes ? <Fact label="Atenção" value={fluid.sourceNotes} /> : null}
        {fluid.source ? (
          <Pressable
            disabled={!fluid.source.reference}
            onPress={() => fluid.source?.reference && Linking.openURL(fluid.source.reference)}
          >
            <Text style={[text.muted, { fontSize: 12 }]}>
              Fonte: <Text style={fluid.source.reference ? { color: colors.accent } : undefined}>{fluid.source.name}</Text>
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Title lead={c.tutorialTitle.lead} highlight={c.tutorialTitle.highlight} />
      {c.steps.map((s, i) => (
        <Card key={i} style={{ gap: 10, padding: 0, overflow: "hidden" }}>
          <Image source={{ uri: s.image }} style={styles.stepImage} contentFit="cover" accessibilityIgnoresInvertColors />
          {s.alert ? (
            <View style={styles.alert}>
              <MaterialCommunityIcons name={ALERT_ICON[s.alert.icon]} size={16} color={colors.accentForeground} />
              <Text style={styles.alertText}>{s.alert.text}</Text>
            </View>
          ) : null}
          <View style={{ padding: 16, paddingTop: 4, gap: 6 }}>
            <Text style={styles.stepNumber}>Passo {i + 1}</Text>
            <Text style={text.strong}>{s.title}</Text>
            {s.detail ? <Text style={text.body}>{s.detail}</Text> : null}
          </View>
        </Card>
      ))}

      <Card style={{ gap: 8 }}>
        <Text style={text.label}>QUANDO TROCAR</Text>
        <Text style={text.body}>{c.changeInfo}</Text>
      </Card>
      {c.safety.length > 0 ? (
        <Card style={{ gap: 8, borderColor: colors.copper }}>
          <Text style={text.label}>SEGURANÇA</Text>
          {c.safety.map((s, i) => (
            <Text key={i} style={text.body}>
              • {s}
            </Text>
          ))}
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <Text style={text.h2}>Registrar verificação</Text>
        <Text style={text.muted}>Como estava o nível?</Text>
        {RESULTS.map((r) => (
          <Pressable
            key={r.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: result === r.value }}
            onPress={() => setResult(r.value)}
            style={[styles.choice, result === r.value && { borderColor: colors.accent, backgroundColor: colors.warningSoft }]}
          >
            <MaterialCommunityIcons
              name={result === r.value ? "radiobox-marked" : "radiobox-blank"}
              size={20}
              color={result === r.value ? colors.accent : colors.foregroundMuted}
            />
            <Text style={text.body}>{r.label}</Text>
          </Pressable>
        ))}
        <TextInput
          value={km}
          onChangeText={(v) => setKm(v.replace(/[^\d.]/g, ""))}
          keyboardType="number-pad"
          placeholder="Quilometragem atual (opcional)"
          placeholderTextColor={colors.foregroundMuted}
          style={styles.input}
        />
        <Button label="Registrar" icon="check" onPress={register} loading={saving} disabled={!result} />
        {saved ? <Text style={text.muted}>{saved}</Text> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  iconTile: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepImage: { width: "100%", aspectRatio: 16 / 9 },
  alert: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  alertText: { color: colors.accentForeground, fontWeight: "700", fontSize: 12 },
  stepNumber: { color: colors.accent, fontWeight: "700", fontSize: 12, letterSpacing: 0.5 },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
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
