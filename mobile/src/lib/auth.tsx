import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { API_URL, ApiError, api, loadToken, saveToken, setUnauthorizedHandler } from "./api";

type User = { name: string | null; email: string | null; image: string | null };
type Result = { ok: true } | { ok: false; error: string | null };

/** Onde o navegador entra: Google direto, cadastro do site ou login do site. */
export type BrowserSignIn = "google" | "cadastro";

type AuthValue = {
  user: User | null;
  loading: boolean;
  /** E-mail e senha na própria tela do app. */
  signInWithPassword: (email: string, password: string) => Promise<Result>;
  /** Google ou cadastro: abre o navegador e volta com um código. */
  signInWithBrowser: (via: BrowserSignIn) => Promise<Result>;
  /** Troca o código de fluidofacil://auth?code=… pela sessão (rota /auth). */
  completeSignIn: (code: string) => Promise<Result>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

// O site devolve o app para este endereço com um código de uso único.
const REDIRECT = "fluidofacil://auth";

// O código pode chegar por dois caminhos ao mesmo tempo (retorno do navegador
// e o link aberto pelo Android na rota /auth). Ele vale uma vez só: a segunda
// troca reaproveita a primeira em vez de falhar com "login expirou".
const exchanges = new Map<string, Promise<Result>>();

const message = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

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

  const startSession = async (token: string) => {
    await saveToken(token);
    setUser((await api.me()).user);
  };

  const completeSignIn: AuthValue["completeSignIn"] = (code) => {
    let pending = exchanges.get(code);
    if (!pending) {
      pending = (async (): Promise<Result> => {
        try {
          await startSession((await api.exchangeCode(code)).token);
          return { ok: true };
        } catch (e) {
          return { ok: false, error: message(e, "Não foi possível entrar. Tente de novo.") };
        }
      })();
      exchanges.set(code, pending);
    }
    return pending;
  };

  const signInWithPassword: AuthValue["signInWithPassword"] = async (email, password) => {
    try {
      await startSession((await api.login(email, password)).token);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: message(e, "Não foi possível entrar.") };
    }
  };

  const signInWithBrowser: AuthValue["signInWithBrowser"] = async (via) => {
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_URL}/mobile/entrar?via=${via}`,
      REDIRECT,
    );
    // No Android o retorno às vezes chega só pela rota /auth (deep link); aí
    // é ela que conclui o login e aqui não há nada a fazer.
    if (result.type !== "success") return { ok: false, error: null };
    const code = Linking.parse(result.url).queryParams?.code;
    if (typeof code !== "string") return { ok: false, error: "Não foi possível entrar. Tente de novo." };
    return completeSignIn(code);
  };

  const signOut = async () => {
    api.logout().catch(() => {});
    await saveToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signInWithPassword, signInWithBrowser, completeSignIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de AuthProvider");
  return ctx;
}
