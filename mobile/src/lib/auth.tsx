import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { API_URL, ApiError, api, loadToken, saveToken, setUnauthorizedHandler } from "./api";

type User = { name: string | null; email: string | null; image: string | null };

type AuthValue = {
  user: User | null;
  loading: boolean;
  /** Abre o login do site no navegador (Google ou e-mail e senha). */
  signIn: () => Promise<{ ok: true } | { ok: false; error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

// O site devolve o app para este endereço com um código de uso único.
const REDIRECT = "fluidofacil://auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Sessão expirada no meio do uso: volta para o login.
    setUnauthorizedHandler(() => {
      saveToken(null);
      setUser(null);
    });
    (async () => {
      try {
        if (await loadToken()) setUser((await api.me()).user);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, []);

  const signIn: AuthValue["signIn"] = async () => {
    const result = await WebBrowser.openAuthSessionAsync(`${API_URL}/mobile/entrar`, REDIRECT);
    if (result.type !== "success") return { ok: false, error: null }; // fechou o navegador
    const code = Linking.parse(result.url).queryParams?.code;
    if (typeof code !== "string") return { ok: false, error: "Não foi possível entrar. Tente de novo." };
    try {
      const { token } = await api.exchangeCode(code);
      await saveToken(token);
      setUser((await api.me()).user);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof ApiError ? e.message : "Não foi possível entrar." };
    }
  };

  const signOut = async () => {
    api.logout().catch(() => {});
    await saveToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de AuthProvider");
  return ctx;
}
