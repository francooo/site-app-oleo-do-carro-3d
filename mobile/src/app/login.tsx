import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button, Screen, text } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

// Entrar: abre o login do site no navegador (Google ou e-mail e senha) e
// volta para o app com a sessão. A mesma conta da versão web.
export default function Login() {
  const { signIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSignIn = async () => {
    setError(null);
    setLoading(true);
    const r = await signIn();
    setLoading(false);
    if (!r.ok && r.error) setError(r.error);
  };

  return (
    <Screen edges={["top", "bottom"]} scroll={false}>
      <View style={styles.wrap}>
        <Image source={require("@/assets/images/icon.png")} style={styles.logo} accessibilityLabel="Fluido Fácil" />
        <Text style={styles.brand}>
          Fluido <Text style={{ color: colors.accent }}>Fácil</Text>
        </Text>
        <Text style={[text.muted, { textAlign: "center" }]}>Seu guia dentro do capô</Text>
        <Text style={styles.headline}>Saiba o que colocar e onde colocar</Text>
      </View>
      <View style={{ gap: 12 }}>
        <Button label="Entrar ou criar conta" icon="login" onPress={onSignIn} loading={loading} />
        <Text style={[text.muted, { textAlign: "center", fontSize: 13 }]}>
          Abre o login do Fluido Fácil no navegador — com Google ou e-mail e senha. Os mesmos carros da
          versão web.
        </Text>
        {error ? <Text style={{ color: colors.error, textAlign: "center" }}>{error}</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  logo: { width: 96, height: 96, borderRadius: 24, marginBottom: 8 },
  brand: { color: colors.foregroundStrong, fontSize: 32, fontWeight: "800" },
  headline: { color: colors.accent, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 16 },
});
