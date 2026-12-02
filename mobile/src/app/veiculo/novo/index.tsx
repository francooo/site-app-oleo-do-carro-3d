import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button, Card, Screen, Title, text } from "@/components/ui";
import { Choice, SpecList, VehicleImage } from "@/components/vehicle";
import { api, type PlateLookup, type VehicleSummary } from "@/lib/api";
import { errorMessage } from "@/lib/use-load";
import { colors, radius } from "@/theme";

// Cadastro pela placa (espelho de /veiculos/novo e /veiculos/novo/placa/[id]
// do site): placa → "É este carro?" → versão (se houver dúvida), km e
// ar-condicionado → mapa. Placa não encontrada, consulta indisponível ou
// limite do dia levam ao cadastro manual com o motivo, como na web.

type Found = Extract<PlateLookup, { status: "found" }>;

const MANUAL_REASON: Record<string, string> = {
  not_found: "nao_encontrada",
  unavailable: "indisponivel",
  not_configured: "indisponivel",
  limit: "limite",
};

const manual = (params: Record<string, string | undefined>) =>
  router.replace({ pathname: "/veiculo/novo/manual", params });

export default function NovoVeiculo() {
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
      } else if (r.status === "invalid") {
        setError("Placa inválida. Use o formato antigo (ABC1234) ou Mercosul (ABC1D23).");
      } else {
        manual({ placa: plate, motivo: MANUAL_REASON[r.status] ?? "indisponivel" });
      }
    } catch (e) {
      setError(errorMessage(e, "Não foi possível consultar a placa."));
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
      router.replace({ pathname: "/veiculo/[id]/mapa", params: { id: vehicleId } });
    } catch (e) {
      setError(errorMessage(e, "Não foi possível cadastrar o carro."));
    } finally {
      setBusy(false);
    }
  };

  if (found) {
    const options = found.versionChoice?.ambiguous ? found.versionChoice.options : [];
    const summary = found.spec ? lookupAsSummary(found) : null;
    return (
      <Screen>
        <Title lead="É este" highlight="carro?" sub={`Placa ${found.plate}`} />
        {summary ? <VehicleImage vehicle={summary} height={150} /> : null}
        <Text style={[styles.carTitle, { textAlign: "center" }]}>
          {found.title ?? "Carro encontrado"}
        </Text>
        {summary ? (
          <Card>
            <SpecList
              vehicle={summary}
              hide={["ac", "km", "plate", ...(options.length ? ["version"] : [])]}
            />
          </Card>
        ) : null}

        {options.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={text.strong}>Qual é a versão?</Text>
            {options.map((o) => (
              <Choice
                key={o.code}
                label={o.name}
                active={fipeCode === o.code}
                onPress={() => setFipeCode(o.code)}
              />
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={text.strong}>Quilometragem atual (opcional)</Text>
          <TextInput
            value={km}
            onChangeText={(value) => setKm(value.replace(/\D/g, ""))}
            keyboardType="number-pad"
            placeholder="Ex.: 45000"
            placeholderTextColor={colors.foregroundMuted}
            style={styles.input}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={text.strong}>Tem ar-condicionado?</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Choice label="Não sei" active={ac === null} onPress={() => setAc(null)} grow />
            <Choice label="Sim" active={ac === "sim"} onPress={() => setAc("sim")} grow />
            <Choice label="Não" active={ac === "nao"} onPress={() => setAc("nao")} grow />
          </View>
        </View>

        {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
        <Button label="Sim, é o meu carro" icon="check" onPress={confirm} loading={busy} />
        <Button
          label="Não é o meu carro"
          variant="secondary"
          onPress={() => manual({ placa: found.plate, motivo: "outro_carro" })}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title
        lead="Qual é a"
        highlight="placa"
        sub="do seu carro? Usamos a placa só para identificar o modelo do carro."
      />
      <TextInput
        value={plate}
        onChangeText={(value) => setPlate(value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7))}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="ABC1D23"
        placeholderTextColor={colors.foregroundMuted}
        style={[styles.input, styles.plate]}
        returnKeyType="search"
        onSubmitEditing={search}
        accessibilityLabel="Placa do carro"
      />
      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
      <Button
        label={busy ? "Buscando seu carro…" : "Buscar meu carro"}
        icon="magnify"
        onPress={search}
        loading={busy}
        disabled={plate.length < 7}
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/veiculo/novo/manual")}
        style={{ alignItems: "center", paddingVertical: 8 }}
      >
        <Text style={{ color: colors.accent, fontWeight: "700" }}>
          Não sei a placa / cadastrar manualmente
        </Text>
      </Pressable>
    </Screen>
  );
}

/** Ficha da consulta (montada no servidor) no formato da lista "ícone + valor". */
function lookupAsSummary(found: Found): VehicleSummary {
  const s = found.spec!;
  return {
    id: "",
    plate: found.plate,
    title: found.title ?? "",
    engineLabel: "",
    make: s.make,
    model: s.model,
    year: s.year,
    version: s.version,
    engineDisplacement: s.engineDisplacement,
    fuel: null,
    fuelLabel: s.fuelLabel,
    hasAirConditioning: null,
    currentKm: null,
    confirmed: false,
    missing: null,
    image: s.image,
    hasCatalog: false,
    summary: { status: "nao_informado", label: "" },
    statuses: [],
  };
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
});
