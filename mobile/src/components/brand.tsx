import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import Svg, { G, Path, Rect } from "react-native-svg";

import { colors } from "@/theme";

// Espelha components/brand/logo.tsx e values-strip.tsx do site: mesma marca,
// mesmas cores, para a tela de login ficar igual nas duas versões.

export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Fluido Fácil">
      <Rect x={2} y={2} width={60} height={60} rx={14} fill="#1a1816" stroke="#d48d45" strokeWidth={2.5} />
      <G fill="none" stroke="#dc9d5c" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M19 27 L22.5 15.5 Q23.3 13 26 13 H38 Q40.7 13 41.5 15.5 L45 27" />
        <Path d="M14 27.5 H50 Q53 27.5 53 30.5 V40 Q53 43 50 43 H14 Q11 43 11 40 V30.5 Q11 27.5 14 27.5 Z" />
        <Path d="M15.5 32 L22 33.5" />
        <Path d="M48.5 32 L42 33.5" />
        <Path d="M11 29 H8.5" />
        <Path d="M53 29 H55.5" />
        <Path d="M15.5 43 V47 Q15.5 48.5 17 48.5 H20 Q21.5 48.5 21.5 47 V43" />
        <Path d="M42.5 43 V47 Q42.5 48.5 44 48.5 H47 Q48.5 48.5 48.5 47 V43" />
      </G>
      <Path
        d="M32 29.5 C32 29.5 25.5 37 25.5 41.5 A6.5 6.5 0 0 0 38.5 41.5 C38.5 37 32 29.5 32 29.5 Z"
        fill="#f0a64a"
        stroke="#1a1816"
        strokeWidth={2}
      />
    </Svg>
  );
}

export function Logo({ tagline }: { tagline?: string }) {
  return (
    <View style={styles.logo}>
      <LogoMark size={56} />
      <View>
        <Text style={styles.wordmark}>
          Fluido <Text style={{ color: colors.accent }}>Fácil</Text>
        </Text>
        {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
      </View>
    </View>
  );
}

const VALUES = [
  { icon: "leaf", label: "Mais conhecimento" },
  { icon: "shield-check-outline", label: "Mais segurança" },
  { icon: "gauge", label: "Mais economia" },
  { icon: "sprout-outline", label: "Um futuro mais longe" },
] as const;

/** Faixa de valores sobre madeira clara (rodapé do login, como no site). */
export function ValuesStrip() {
  return (
    <View style={styles.strip}>
      <Image source={require("@/assets/images/madeira.webp")} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255, 228, 188, 0.27)" }]} />
      {VALUES.map((v) => (
        <View key={v.label} style={styles.value}>
          <MaterialCommunityIcons name={v.icon} size={24} color={WOOD_FG} />
          <Text style={styles.valueText}>{v.label.toUpperCase()}</Text>
        </View>
      ))}
    </View>
  );
}

export function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

const WOOD_FG = "#2a1b0e";

const styles = StyleSheet.create({
  logo: { flexDirection: "row", alignItems: "center", gap: 12 },
  wordmark: { color: colors.foregroundStrong, fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  tagline: { color: colors.foregroundMuted, fontSize: 12, fontWeight: "500", marginTop: 2 },
  strip: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 18,
    backgroundColor: "#d7ad78",
    overflow: "hidden",
  },
  value: { flex: 1, alignItems: "center", gap: 6 },
  valueText: { color: WOOD_FG, fontSize: 10, fontWeight: "800", letterSpacing: 0.4, textAlign: "center" },
});
