import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { VehicleFormInput, VehicleFormOptions } from "@/lib/api";
import { colors } from "@/theme";

import { Button, text } from "./ui";

// Formulário do carro (cadastro manual e "Editar dados"), espelho de
// components/vehicle/vehicle-form.tsx do site: mesmos campos, rótulos, dicas
// e listas (que vêm do servidor em /api/v1/vehicle-form).

type Icon = ComponentProps<typeof MaterialCommunityIcons>["name"];

export const EMPTY_FORM: VehicleFormInput = {
  make: "",
  model: "",
  year: "",
  version: "",
  engineDisplacement: "",
  fuel: "",
  hasAirConditioning: "",
  currentKm: "",
  plate: "",
};

export function VehicleForm({
  options,
  initial,
  submitLabel,
  onSubmit,
  cancelLabel,
  onCancel,
}: {
  options: VehicleFormOptions;
  initial: VehicleFormInput;
  submitLabel: string;
  /** Devolve a mensagem de erro do servidor, ou null quando deu certo. */
  onSubmit: (input: VehicleFormInput) => Promise<string | null>;
  cancelLabel: string;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof VehicleFormInput) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    setError(null);
    setBusy(true);
    const message = await onSubmit(form);
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <View style={{ gap: 12 }}>
      <Row icon="car" label="Marca">
        <TextInput
          value={form.make}
          onChangeText={set("make")}
          placeholder="Ex.: Fiat"
          placeholderTextColor={PLACEHOLDER}
          autoCorrect={false}
          style={styles.input}
        />
      </Row>
      <View style={styles.chips}>
        {options.makes.map((m) => (
          <Pressable
            key={m}
            onPress={() => set("make")(m)}
            style={[styles.chip, form.make === m && styles.chipActive]}
          >
            <Text style={{ color: form.make === m ? colors.accent : colors.foregroundMuted, fontSize: 13 }}>
              {m}
            </Text>
          </Pressable>
        ))}
      </View>
      <Row icon="car-side" label="Modelo">
        <TextInput
          value={form.model}
          onChangeText={set("model")}
          placeholder="Ex.: Uno"
          placeholderTextColor={PLACEHOLDER}
          autoCorrect={false}
          style={styles.input}
        />
      </Row>
      <Select
        icon="calendar"
        label="Ano"
        value={form.year}
        options={options.years.map((y) => ({ value: String(y), label: String(y) }))}
        onChange={set("year")}
      />
      <Row icon="layers-outline" label="Versão">
        <TextInput
          value={form.version}
          onChangeText={set("version")}
          placeholder="Ex.: Way, Attractive"
          placeholderTextColor={PLACEHOLDER}
          style={styles.input}
        />
      </Row>
      <Select
        icon="engine-outline"
        label="Motorização"
        value={form.engineDisplacement}
        options={[
          { value: "", label: "Selecione" },
          ...options.engineDisplacements.map((d) => ({ value: d, label: d })),
        ]}
        onChange={set("engineDisplacement")}
      />
      <Select
        icon="gas-station-outline"
        label="Combustível"
        value={form.fuel}
        options={[{ value: "", label: "Selecione" }, ...options.fuels]}
        onChange={set("fuel")}
      />
      <Select
        icon="snowflake"
        label="Ar-condicionado"
        hint="Muda a capacidade do arrefecimento"
        value={form.hasAirConditioning}
        options={[
          { value: "", label: "Não sei" },
          { value: "sim", label: "Sim" },
          { value: "nao", label: "Não" },
        ]}
        onChange={set("hasAirConditioning")}
      />
      <Row icon="speedometer" label="Quilometragem atual">
        <TextInput
          value={form.currentKm}
          onChangeText={(v) => set("currentKm")(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="Digite os km"
          placeholderTextColor={PLACEHOLDER}
          style={styles.input}
        />
      </Row>
      <Row icon="card-text-outline" label="Placa" hint="Opcional">
        <TextInput
          value={form.plate}
          onChangeText={(v) => set("plate")(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="ABC1D23"
          placeholderTextColor={PLACEHOLDER}
          style={styles.input}
        />
      </Row>

      {error ? (
        <View style={styles.error}>
          <Text style={{ color: colors.error }}>{error}</Text>
        </View>
      ) : null}
      <Button label={submitLabel} icon="arrow-right" onPress={submit} loading={busy} />
      <Button label={cancelLabel} variant="secondary" onPress={onCancel} disabled={busy} />
    </View>
  );
}

const PLACEHOLDER = "rgba(179,164,141,0.7)";

/** Linha "ícone + rótulo | valor" do formulário do site. */
function Row({
  icon,
  label,
  hint,
  children,
}: {
  icon: Icon;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.accent} />
      <View style={{ width: 116 }}>
        <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "600" }}>{label}</Text>
        {hint ? <Text style={[text.muted, { fontSize: 11, lineHeight: 14 }]}>{hint}</Text> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/** Lista de escolha (o <select> do site) numa folha que sobe da base. */
function Select({
  icon,
  label,
  hint,
  value,
  options,
  onChange,
}: {
  icon: Icon;
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? "Selecione";
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <Row icon={icon} label={label} hint={hint}>
          <View style={[styles.input, styles.selectValue]}>
            <Text
              style={{ flex: 1, fontSize: 16, color: value ? colors.foregroundStrong : PLACEHOLDER }}
            >
              {current}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={20} color={colors.foregroundMuted} />
          </View>
        </Row>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <Text style={[text.h2, { padding: 16 }]}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value || "vazio"}
            style={{ maxHeight: 420 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                style={styles.option}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 16,
                    color: item.value === value ? colors.accent : colors.foreground,
                    fontWeight: item.value === value ? "700" : "400",
                  }}
                >
                  {item.label}
                </Text>
                {item.value === value ? (
                  <MaterialCommunityIcons name="check" size={20} color={colors.accent} />
                ) : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

/** Rolagem padrão das telas de formulário (teclado não cobre os campos). */
export function FormScroll({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 60,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  input: { color: colors.foregroundStrong, fontSize: 16, paddingVertical: 12 },
  selectValue: { flexDirection: "row", alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: -4 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { borderColor: colors.accent, backgroundColor: colors.warningSoft },
  error: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.errorSoft,
    padding: 12,
  },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    backgroundColor: colors.surfaceLow,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
