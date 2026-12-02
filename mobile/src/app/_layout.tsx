import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/lib/auth";
import { colors } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    primary: colors.accent,
    text: colors.foregroundStrong,
    border: colors.border,
  },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <AuthProvider>
            <StatusBar style="light" />
            <RootStack />
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Mesmas telas da versão web (docs/MOBILE-PARIDADE.md): abas Início,
// Garagem e Configurações, e as telas do carro por cima delas.
function RootStack() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return null;
  const loggedIn = !!user;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.accent,
        headerTitleStyle: { color: colors.foregroundStrong, fontWeight: "700" },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="veiculo/novo/index" options={{ title: "Adicionar carro" }} />
        <Stack.Screen name="veiculo/novo/manual" options={{ title: "Cadastrar carro" }} />
        <Stack.Screen name="veiculo/[id]/index" options={{ title: "Seu carro" }} />
        <Stack.Screen name="veiculo/[id]/confirmar" options={{ title: "Confirme seu veículo" }} />
        <Stack.Screen name="veiculo/[id]/editar" options={{ title: "Editar dados" }} />
        <Stack.Screen name="veiculo/[id]/mapa" options={{ title: "Mapa de fluidos" }} />
        <Stack.Screen name="veiculo/[id]/status" options={{ title: "Status dos fluidos" }} />
        <Stack.Screen name="veiculo/[id]/fluido/[code]/index" options={{ title: "" }} />
        <Stack.Screen name="veiculo/[id]/fluido/[code]/tutorial" options={{ title: "Passo a passo" }} />
      </Stack.Protected>
      <Stack.Screen name="auth" options={{ headerShown: false }} />
    </Stack>
  );
}
