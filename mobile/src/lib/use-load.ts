import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { ApiError } from "./api";

/**
 * Carrega dados da API e recarrega sempre que a tela volta ao foco (ex.:
 * depois de cadastrar ou editar um carro), como as páginas do site, que são
 * renderizadas de novo a cada navegação.
 */
export function useLoad<T>(loader: () => Promise<T>, fallbackError: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setError(null);
      setData(await loader());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : fallbackError);
    }
  }, [loader, fallbackError]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, error, reload };
}

/** Mensagem de erro amigável de uma chamada à API. */
export const errorMessage = (e: unknown, fallback: string) =>
  e instanceof ApiError ? e.message : fallback;
