import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button, Card, Screen, text } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

// Configurações (espelho de app/(app)/configuracoes/page.tsx): inicial, nome,
// e-mail e "Sair da conta". Como no site, não há ajustes para editar ainda.
export default function Configuracoes() {
  const { user, signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const initial = (user?.name ?? user?.email ?? "?").trim().charAt(0).toUpperCase();

  return (
    <Screen>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={styles.avatar}>
          <Text style={styles.initial}>{initial}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {user?.name ? <Text style={text.strong}>{user.name}</Text> : null}
          {user?.email ? <Text style={text.muted}>{user.email}</Text> : null}
        </View>
      </Card>
      <Button
        label="Sair da conta"
        icon="logout"
        variant="secondary"
        loading={leaving}
        onPress={async () => {
          setLeaving(true);
          await signOut();
        }}
      />
      <Button label="Voltar para a garagem" variant="secondary" onPress={() => router.navigate("/garagem")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.copper,
  },
  initial: { color: colors.accent, fontSize: 24, fontWeight: "800" },
});
