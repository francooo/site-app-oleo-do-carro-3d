"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Recarrega os dados do servidor a cada `everyMs` enquanto montado, por no
 * máximo `forMs` — a tela troca sozinha quando a curadoria automática publica.
 */
export function AutoRefresh({ everyMs = 15_000, forMs = 10 * 60_000 }) {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => {
      if (Date.now() - started > forMs) clearInterval(id);
      else router.refresh();
    }, everyMs);
    return () => clearInterval(id);
  }, [router, everyMs, forMs]);
  return null;
}
