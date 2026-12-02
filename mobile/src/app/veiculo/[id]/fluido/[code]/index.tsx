import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, type ComponentProps, type ReactNode } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { Button, Card, ErrorBox, FluidIcon, Loading, Screen, StatusBadge, Title, text } from "@/components/ui";
import { VehicleContextBar } from "@/components/vehicle";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { colors } from "@/theme";

// Detalhe do fluido (espelho de /veiculos/[id]/fluidos/[tipo]): função,
// especificação, capacidade, como verificar e, separado, quando trocar.
// Fonte, data e ressalva no rodapé; o tutorial fica numa tela própria.

const NOT_CURATED = "Ainda não curado para o seu carro — consulte o manual do proprietário.";

export default function Fluido() {
  const { id, code } = useLocalSearchParams<{ id: string; code: string }>();
  const loader = useCallback(() => api.vehicle(id), [id]);
  const { data, error, reload } = useLoad(loader, "Não foi possível carregar o fluido.");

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
  const words = f.label.split(" ");
  const tutorial = () =>
    router.push({ pathname: "/veiculo/[id]/fluido/[code]/tutorial", params: { id, code: f.code } });

  return (
    <Screen>
      <Stack.Screen options={{ title: "Detalhe do fluido" }} />
      <Title lead={words.slice(0, -1).join(" ")} highlight={words.at(-1)} />
      <VehicleContextBar vehicle={data.vehicle} />

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <Image source={{ uri: f.content.image }} style={{ width: "100%", aspectRatio: 394 / 220 }} contentFit="cover" />
        <View style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <FluidIcon code={f.code} size={28} />
            <StatusBadge status={f.status.status} label={f.status.label} />
          </View>
          <Text style={text.muted}>
            Última verificação:{" "}
            <Text style={{ color: colors.foreground, fontWeight: "600" }}>
              {f.status.lastCheckAt ? formatDate(f.status.lastCheckAt) : "--/--/----"}
            </Text>
            {f.status.reason ? ` · ${f.status.reason}` : ""}
          </Text>
          <Button label="Como verificar passo a passo" icon="arrow-right" onPress={tutorial} />
        </View>
      </Card>

      <Info icon="water-outline" title="Para que serve?">
        {f.description}
      </Info>
      <Info icon="file-document-outline" title="Especificação">
        {f.specification ?? NOT_CURATED}
      </Info>
      <Info icon="oil" title="Capacidade">
        {f.capacity
          ? `${f.capacity.value}${f.capacity.note ? `\n${f.capacity.note}` : ""}`
          : f.code === "brake" && f.sourceNotes
            ? "Não se completa o circuito em casa — veja as observações abaixo."
            : NOT_CURATED}
      </Info>
      <Info icon="magnify" title="Como verificar">
        {f.content.howToCheck}
      </Info>

      <Card style={{ gap: 8 }}>
        <Text style={text.h2}>Quando trocar</Text>
        <Text style={text.muted}>Verificar o nível é com você; a troca do fluido é outra tarefa.</Text>
        <Text style={text.body}>{f.changeInterval ?? f.content.changeInfo}</Text>
        {f.sourceNotes ? <Text style={text.body}>{f.sourceNotes}</Text> : null}
      </Card>

      {f.content.safety.length > 0 ? (
        <Card style={{ gap: 8, borderColor: colors.copper }}>
          <Text style={text.h2}>Segurança</Text>
          {f.content.safety.map((s) => (
            <Text key={s} style={text.body}>
              • {s}
            </Text>
          ))}
        </Card>
      ) : null}

      <Text style={[text.muted, { fontSize: 12 }]}>
        {f.source ? (
          <>
            Fonte:{" "}
            <Text
              style={f.source.reference ? { color: colors.accent } : undefined}
              onPress={f.source.reference ? () => Linking.openURL(f.source!.reference!) : undefined}
            >
              {f.source.name}
            </Text>
            {f.source.verifiedAt ? ` · revisado em ${formatDate(f.source.verifiedAt)}` : ""}. Valores
            do manual para este motor; confirme no manual do seu carro se a versão for outra.
          </>
        ) : (
          "Orientação geral, não específica do seu carro. Especificações e capacidades estão no manual do proprietário."
        )}
      </Text>

      <Button label="Como verificar passo a passo" icon="arrow-right" onPress={tutorial} />
    </Screen>
  );
}

function Info({
  icon,
  title,
  children,
}: {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  title: string;
  children: ReactNode;
}) {
  return (
    <Card style={styles.info}>
      <View style={styles.infoIcon}>
        <MaterialCommunityIcons name={icon} size={22} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={text.strong}>{title}</Text>
        <Text style={text.body}>{children}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  info: { flexDirection: "row", gap: 12 },
  infoIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
