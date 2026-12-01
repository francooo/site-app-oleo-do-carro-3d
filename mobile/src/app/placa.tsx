import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button, Card, Screen, Title, text } from "@/components/ui";
import { API_URL, ApiError, api, type PlateLookup } from "@/lib/api";
import { colors, radius } from "@/theme";

// Cadastro pela placa (mesmo fluxo da versão web): placa → "É este carro?"
// → versão (se houver dúvida), km e ar-condicionado → mapa de fluidos.

const REASON: Record<string, string> = {
  invalid: "Placa inválida. Use o formato antigo (ABC1234) ou Mercosul (ABC1D23).",
  not_found: "Não encontramos essa placa.",
  unavailable: "A consulta pela placa está indisponível agora.",
  not_configured: "A consulta pela placa está indisponível agora.",
  limit: "Você atingiu o limite de consultas de hoje.",
};

type Found = Extract<PlateLookup, { status: "found" }>;

export default function Placa() {
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [fipeCode, setFipeCode] = useState<string | null>(null);
  const [km, setKm] = useState("");
  const [ac, setAc] = useState<"sim" | "nao" | null>(null);

  const search = async () => {
    setError(null);
    setBusy(true);
    try {
      const r = await api.lookupPlate(plate);
      if (r.status === "found") {
        setFound(r);
        setFipeCode(r.versionChoice?.chosen?.code ?? null);
      } else {
        setError(REASON[r.status] ?? "Não foi possível consultar a placa.");
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível consultar a placa.");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!found) return;
    setError(null);
    setBusy(true);
    try {
      const { vehicleId } = await api.confirmVehicle({
        lookupId: found.lookupId,
        fipeCode,
        currentKm: km || undefined,
        hasAirConditioning: ac,
      });
      router.replace({ pathname: "/veiculo/[id]", params: { id: vehicleId } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível cadastrar o carro.");
    } finally {
      setBusy(false);
    }
  };

  if (found) {
    const options = found.versionChoice?.ambiguous ? found.versionChoice.options : [];
    return (
      <Screen>
        <Title lead="É este" highlight="carro?" sub={`Placa ${found.plate}`} />
        <Card style={{ gap: 4 }}>
          <Text style={styles.carTitle}>{found.title ?? "Carro encontrado"}</Text>
          {found.versionChoice?.chosen && !options.length ? (
            <Text style={text.muted}>{found.versionChoice.chosen.name}</Text>
          ) : null}
        </Card>

        {options.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={text.strong}>Qual é a versão?</Text>
            {options.map((o) => (
              <Choice key={o.code} label={o.name} active={fipeCode === o.code} onPress={() => setFipeCode(o.code)} />
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={text.strong}>Quilometragem atual (opcional)</Text>
          <TextInput
            value={km}
            onChangeText={(v) => setKm(v.replace(/[^\d.]/g, ""))}
            keyboardType="number-pad"
            placeholder="Ex.: 45.000"
            placeholderTextColor={colors.foregroundMuted}
            style={styles.input}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={text.strong}>Tem ar-condicionado?</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Choice label="Sim" active={ac === "sim"} onPress={() => setAc("sim")} grow />
            <Choice label="Não" active={ac === "nao"} onPress={() => setAc("nao")} grow />
            <Choice label="Não sei" active={ac === null} onPress={() => setAc(null)} grow />
          </View>
        </View>

        {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
        <Button label="Sim, é o meu carro" icon="check" onPress={confirm} loading={busy} />
        <Button
          label="Não é o meu carro"
          variant="secondary"
          onPress={() => {
            setFound(null);
            setPlate("");
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title lead="Qual é a" highlight="placa" sub="do seu carro? Usamos a placa só para identificar o modelo." />
      <TextInput
        value={plate}
        onChangeText={(v) => setPlate(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7))}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="ABC1D23"
        placeholderTextColor={colors.foregroundMuted}
        style={[styles.input, styles.plate]}
        returnKeyType="search"
        onSubmitEditing={search}
        accessibilityLabel="Placa do carro"
      />
      {error ? (
        <Card style={{ gap: 10 }}>
          <Text style={text.body}>{error}</Text>
          <Text style={text.muted}>
            Você pode cadastrar o carro informando marca, modelo e ano na versão web.
          </Text>
          <Button
            label="Cadastrar manualmente no site"
            variant="secondary"
            icon="open-in-new"
            onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/veiculos/novo/manual`)}
          />
        </Card>
      ) : null}
      <Button label={busy ? "Buscando seu carro…" : "Buscar meu carro"} icon="magnify" onPress={search} loading={busy} disabled={plate.length < 7} />
    </Screen>
  );
}

function Choice({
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
      <Text style={{ color: active ? colors.accent : colors.foreground, fontWeight: "600", textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carTitle: { color: colors.foregroundStrong, fontSize: 22, fontWeight: "800" },
  input: {
    minHeight: 52,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLowest,
    color: colors.foregroundStrong,
    fontSize: 17,
    paddingHorizontal: 16,
  },
  plate: { fontSize: 30, fontWeight: "800", letterSpacing: 4, textAlign: "center", minHeight: 72 },
  choice: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
});
