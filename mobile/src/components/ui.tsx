import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { FluidCode, FluidStatus } from "@/lib/api";
import { colors, radius, STATUS_COLORS } from "@/theme";

export function Screen({
  children,
  scroll = true,
  edges = ["bottom"],
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: ("top" | "bottom")[];
}) {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Título em duas cores, como na versão web ("Mapa de **fluidos**"). */
export function Title({ lead, highlight, sub }: { lead: string; highlight?: string; sub?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.title}>
        {lead} {highlight ? <Text style={{ color: colors.accent }}>{highlight}</Text> : null}
      </Text>
      {sub ? <Text style={styles.muted}>{sub}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  loading?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof MaterialCommunityIcons>["name"];
}) {
  const primary = variant === "primary";
  const fg = primary ? colors.accentForeground : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        primary ? { backgroundColor: pressed ? colors.accentActive : colors.accent } : styles.buttonSecondary,
        (disabled || loading) && { opacity: 0.55 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <MaterialCommunityIcons name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function StatusBadge({ status, label }: { status: FluidStatus; label: string }) {
  const c = STATUS_COLORS[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg, borderColor: c.fg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

const FLUID_ICON: Record<FluidCode, ComponentProps<typeof MaterialCommunityIcons>["name"]> = {
  oil: "oil",
  brake: "car-brake-alert",
  coolant: "coolant-temperature",
  washer: "wiper-wash",
};

export function FluidIcon({ code, size = 24, color = colors.accent }: { code: FluidCode; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={FLUID_ICON[code] ?? "water"} size={size} color={color} />;
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ gap: 12, borderColor: colors.error }}>
      <Text style={styles.body}>{message}</Text>
      {onRetry ? <Button label="Tentar de novo" variant="secondary" onPress={onRetry} /> : null}
    </Card>
  );
}

export function Fact({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={text.label}>{label.toUpperCase()}</Text>
      <Text style={text.body}>{value}</Text>
      {note ? <Text style={[text.muted, { fontSize: 12 }]}>{note}</Text> : null}
    </View>
  );
}

export const text = StyleSheet.create({
  h2: { color: colors.foregroundStrong, fontSize: 19, fontWeight: "800" },
  body: { color: colors.foreground, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.foregroundMuted, fontSize: 14, lineHeight: 20 },
  label: { color: colors.foregroundMuted, fontSize: 12, fontWeight: "600", letterSpacing: 0.4 },
  strong: { color: colors.foregroundStrong, fontSize: 16, fontWeight: "700" },
}) satisfies Record<string, TextStyle>;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  title: { color: colors.foregroundStrong, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  muted: text.muted,
  body: text.body,
  card: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: 16,
  },
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  buttonSecondary: { borderWidth: 1, borderColor: colors.copper, backgroundColor: "transparent" },
  buttonText: { fontSize: 16, fontWeight: "700" },
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
});
