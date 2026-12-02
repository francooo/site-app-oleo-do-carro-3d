import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Button, Loading, Screen, text } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

/**
 * fluidofacil://auth?code=… — volta do login no navegador. No Android esse
 * link abre o app nesta rota (antes não existia e dava "Unmatched Route").
 * Troca o código pela sessão e segue para a Garagem.
 */
export default function AuthCallback() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const { user, completeSignIn } = useAuth();
  const [error, setError] = useState<string | null>(
    typeof code === "string" && code ? null : "O login não voltou com um código. Tente de novo.",
  );

  useEffect(() => {
    if (typeof code !== "string" || !code) return;
    let alive = true;
    completeSignIn(code).then((r) => {
      if (alive && !r.ok) setError(r.error ?? "Não foi possível entrar. Tente de novo.");
    });
    return () => {
      alive = false;
    };
  }, [code, completeSignIn]);

  if (user) return <Redirect href="/" />;
  if (!error) return <Loading />;
  return (
    <Screen edges={["top", "bottom"]} scroll={false}>
      <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
        <Text style={[text.h2, { textAlign: "center" }]}>Não deu para entrar</Text>
        <Text style={[text.muted, { textAlign: "center", color: colors.foreground }]}>{error}</Text>
        <Button label="Voltar para o login" onPress={() => router.replace("/login")} />
      </View>
    </Screen>
  );
}
