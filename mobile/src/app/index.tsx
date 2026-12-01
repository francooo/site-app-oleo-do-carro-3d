import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, Card, ErrorBox, Loading, StatusBadge, Title, text } from "@/components/ui";
import { ApiError, api, type VehicleSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

// Garagem: os carros da conta (os mesmos da versão web), com o status de
// cada um. Tocar abre o mapa de fluidos.
export default function Garagem() {
  const { user, signOut } = useAuth();
  const [vehicles, setVehicles] = useState<VehicleSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setVehicles((await api.vehicles()).vehicles);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível carregar seus carros.");
    }
  }, []);

  // Recarrega ao voltar para a tela (ex.: depois de cadastrar um carro).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["bottom"]}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={signOut} accessibilityLabel="Sair" hitSlop={10}>
              <MaterialCommunityIcons name="logout" size={22} color={colors.foregroundMuted} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <Title
          lead="Minha"
          highlight="garagem"
          sub={user?.name ? `Olá, ${user.name.split(" ")[0]}. Escolha o carro que você quer cuidar agora.` : "Escolha o carro que você quer cuidar agora."}
        />
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!vehicles && !error ? <Loading /> : null}
        {vehicles?.length === 0 ? (
          <Card style={{ gap: 8 }}>
            <Text style={text.strong}>Nenhum carro ainda</Text>
            <Text style={text.muted}>Cadastre pela placa e veja onde vai cada fluido no seu motor.</Text>
          </Card>
        ) : null}
        {vehicles?.map((v) => (
          <Pressable
            key={v.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/veiculo/[id]", params: { id: v.id } })}
            style={({ pressed }) => [styles.car, pressed && { borderColor: colors.accent }]}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.carTitle}>{v.title}</Text>
              <Text style={text.muted}>
                {[v.engineLabel, v.plate].filter(Boolean).join(" · ")}
              </Text>
              <StatusBadge status={v.summary.status} label={v.summary.label} />
              {!v.hasCatalog ? (
                <Text style={[text.muted, { fontSize: 12 }]}>Ficha do motor ainda em curadoria</Text>
              ) : null}
            </View>
            <MaterialCommunityIcons name="chevron-right" size={26} color={colors.accent} />
          </Pressable>
        ))}
        <Button label="Adicionar carro" icon="plus" onPress={() => router.push("/placa")} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  car: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
  },
  carTitle: { color: colors.foregroundStrong, fontSize: 20, fontWeight: "800" },
});
