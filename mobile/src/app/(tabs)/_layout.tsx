import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

import { colors } from "@/theme";

// Barra inferior igual à da versão web (components/app-shell/nav-items.ts):
// Início, Garagem e Configurações.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { color: colors.foregroundStrong, fontWeight: "700" },
        tabBarStyle: {
          backgroundColor: colors.surfaceLowest,
          borderTopColor: "rgba(196,122,44,0.35)",
          height: 64,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.foregroundMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Início",
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-variant-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="garagem"
        options={{
          title: "Garagem",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="garage-variant" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="configuracoes"
        options={{
          title: "Configurações",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog-outline" color={color as string} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
