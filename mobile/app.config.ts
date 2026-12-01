import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * App Fluido Fácil. Só valores públicos (EXPO_PUBLIC_*) chegam ao app; nenhum
 * segredo (banco, chaves de placa, Google) fica aqui — o app fala só com a
 * API do site na Vercel (/api/v1), que aplica as mesmas regras da versão web.
 */
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? "br.com.fluidofacil.app";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Fluido Fácil",
  slug: "fluido-facil",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  // Volta do login pelo navegador: /mobile/entrar → fluidofacil://auth?code=…
  scheme: "fluidofacil",
  userInterfaceStyle: "dark",
  backgroundColor: "#11100f",
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: { foregroundImage: "./assets/images/adaptive-icon.png", backgroundColor: "#1a1816" },
    predictiveBackGestureEnabled: false,
  },
  web: { output: "single", favicon: "./assets/images/favicon.png" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-splash-screen",
      { backgroundColor: "#11100f", image: "./assets/images/splash-icon.png", imageWidth: 120 },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  owner: "francooo",
  extra: {
    // Projeto @francooo/fluido-facil no expo.dev (o ID não é segredo).
    eas: { projectId: "7fe8a86c-a8fa-4768-bb3d-e654250b59de" },
  },
});
