import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRef, useState, type ComponentProps, type ComponentRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { GoogleG, Logo, ValuesStrip } from "@/components/brand";
import { useAuth, type BrowserSignIn } from "@/lib/auth";
import { colors } from "@/theme";

/**
 * Login igual ao do site (app/(auth)/layout.tsx + login/page.tsx no celular):
 * logo e slogan, cofre do motor, card "Entrar" com e-mail e senha, Cadastrar,
 * "ou" e Entrar com Google, e a faixa de valores em madeira. E-mail e senha
 * entram direto pela API; Google e Cadastrar abrem o navegador e voltam.
 */
export default function Login() {
  const { signInWithPassword, signInWithBrowser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<"senha" | BrowserSignIn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const onPassword = async () => {
    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha.");
      return;
    }
    setError(null);
    setBusy("senha");
    const r = await signInWithPassword(email, password);
    setBusy(null);
    if (!r.ok) setError(r.error);
  };

  const onBrowser = async (via: BrowserSignIn) => {
    setError(null);
    setBusy(via);
    const r = await signInWithBrowser(via);
    setBusy(null);
    if (!r.ok && r.error) setError(r.error);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          {/* Marca + cofre do motor */}
          <View style={styles.hero}>
            <Logo tagline="Seu guia dentro do capô" />
            <Text style={styles.slogan}>Saiba o que colocar e onde colocar</Text>
            <View style={styles.heroImage}>
              <Image
                source={require("@/assets/images/hero-capo.webp")}
                style={{ width: "100%", aspectRatio: 1440 / 780 }}
                contentFit="cover"
                accessibilityLabel="Cofre do motor aberto com os reservatórios indicados"
              />
              <FadeToBackground />
            </View>
          </View>

          {/* Formulário */}
          <View style={styles.cardWrap}>
            <View style={styles.card}>
              <Text style={styles.title}>Entrar</Text>

              <Field
                label="E-mail"
                icon="email-outline"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <Field
                ref={passwordRef}
                label="Senha"
                icon="lock-outline"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={onPassword}
                trailing={
                  <Pressable
                    onPress={() => setShowPassword((s) => !s)}
                    hitSlop={10}
                    accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color={colors.foregroundMuted}
                    />
                  </Pressable>
                }
              />

              {error ? (
                <View style={styles.error}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={onPassword}
                disabled={!!busy}
                style={({ pressed }) => [
                  styles.primary,
                  { backgroundColor: pressed ? colors.accentActive : colors.accent },
                  busy && { opacity: 0.6 },
                ]}
              >
                {busy === "senha" ? (
                  <ActivityIndicator color={colors.accentForeground} />
                ) : (
                  <>
                    <Text style={styles.primaryText}>Entrar</Text>
                    <MaterialCommunityIcons
                      name="arrow-right"
                      size={22}
                      color={colors.accentForeground}
                      style={styles.arrow}
                    />
                  </>
                )}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => onBrowser("cadastro")}
                disabled={!!busy}
                style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: colors.surface }]}
              >
                {busy === "cadastro" ? (
                  <ActivityIndicator color={colors.accent} />
                ) : (
                  <Text style={styles.secondaryText}>Cadastrar</Text>
                )}
              </Pressable>

              <View style={styles.divider}>
                <View style={styles.rule} />
                <Text style={styles.or}>ou</Text>
                <View style={styles.rule} />
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => onBrowser("google")}
                disabled={!!busy}
                style={({ pressed }) => [styles.google, pressed && { backgroundColor: "#ffffff" }]}
              >
                {busy === "google" ? (
                  <ActivityIndicator color="#1f1f1f" />
                ) : (
                  <>
                    <GoogleG />
                    <Text style={styles.googleText}>Entrar com Google</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>

          <ValuesStrip />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Degradê do fim da foto para o fundo (o site usa mask-image). */
function FadeToBackground() {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.6" stopColor={colors.background} stopOpacity={0} />
          <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="1" height="1" fill="url(#fade)" />
    </Svg>
  );
}

type FieldProps = ComponentProps<typeof TextInput> & {
  label: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  trailing?: React.ReactNode;
};

function Field({ label, icon, trailing, ref, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.field, focused && { borderColor: colors.accent }]}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.foregroundMuted} />
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor="rgba(179,164,141,0.6)"
          selectionColor={colors.accent}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...input}
        />
        {trailing}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hero: { alignItems: "center", paddingHorizontal: 16, paddingTop: 24 },
  slogan: { color: colors.accent, fontSize: 14, fontWeight: "700", marginTop: 16, textAlign: "center" },
  heroImage: { width: "100%", marginTop: 8, marginBottom: -40 },
  cardWrap: { paddingHorizontal: 16, paddingBottom: 32, zIndex: 1 },
  card: {
    backgroundColor: "rgba(38,35,33,0.96)",
    borderColor: "rgba(196,122,44,0.45)",
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    gap: 16,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  title: { color: colors.foregroundStrong, fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  label: { color: colors.foregroundMuted, fontSize: 14, fontWeight: "500" },
  field: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(11,10,9,0.8)",
  },
  input: { flex: 1, color: colors.foreground, fontSize: 16, paddingVertical: 10 },
  error: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.errorSoft,
    padding: 12,
  },
  errorText: { color: colors.error, fontSize: 14 },
  primary: {
    minHeight: 56,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  primaryText: { color: colors.accentForeground, fontSize: 16, fontWeight: "800" },
  arrow: { position: "absolute", right: 20 },
  secondary: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(240,166,74,0.7)",
    backgroundColor: "rgba(11,10,9,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.accent, fontSize: 16, fontWeight: "800" },
  divider: { flexDirection: "row", alignItems: "center", gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { color: colors.foregroundMuted, fontSize: 12 },
  google: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: "#f4efe7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  googleText: { color: "#1f1f1f", fontSize: 14, fontWeight: "700" },
});
