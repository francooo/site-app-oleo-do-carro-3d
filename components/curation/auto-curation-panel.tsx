"use client";

import { Bot, ExternalLink, RotateCcw, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { buttonClasses } from "@/components/ui/button-styles";
import {
  enqueueAllUncurated,
  reprocessJob,
  revokeJob,
  runNextJob,
} from "@/lib/curation/auto-actions";

export type AutoJobRow = {
  id: string;
  title: string;
  status: "queued" | "running" | "published" | "failed" | "revoked";
  attempts: number;
  lastError: string | null;
  layoutCode: string | null;
  sourceUrl: string | null;
  sourceTitle: string | null;
  missing: string[];
  updatedAt: string;
};

const STATUS: Record<AutoJobRow["status"], { label: string; className: string }> = {
  queued: { label: "Na fila", className: "border-border text-foreground-muted" },
  running: { label: "Rodando", className: "border-accent text-accent" },
  published: { label: "Publicado", className: "border-success/60 text-success" },
  failed: { label: "Falhou", className: "border-error/60 text-error" },
  revoked: { label: "Revogado", className: "border-border text-foreground-muted" },
};

/**
 * Curadoria automática: a IA busca o manual, extrai os fluidos e o cofre e
 * publica sozinha. Aqui só se acompanha — e, se precisar, reprocessa ou
 * revoga. Nenhum passo manual é obrigatório.
 */
export function AutoCurationPanel({ jobs }: { jobs: AutoJobRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string; queued?: number }>, done: string) =>
    start(async () => {
      const r = await fn();
      setMessage(r.ok ? (r.queued != null ? `${r.queued} carro(s) na fila. ${done}` : done) : (r.error ?? "Erro."));
      router.refresh();
    });

  return (
    <section className="border-copper/40 bg-surface-low/60 mt-6 flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-heading text-foreground-strong flex flex-1 items-center gap-2 text-lg font-bold">
          <Bot className="text-accent h-5 w-5" aria-hidden="true" />
          Curadoria automática ({jobs.length})
        </h2>
        <button
          type="button"
          disabled={pending}
          className={buttonClasses("secondary")}
          onClick={() => act(enqueueAllUncurated, "Processando em segundo plano.")}
        >
          Enfileirar carros sem dados
        </button>
        <button
          type="button"
          disabled={pending}
          className={buttonClasses("secondary")}
          onClick={() => act(runNextJob, "Rodando o próximo da fila.")}
        >
          Rodar próximo agora
        </button>
      </div>
      <p className="text-foreground-muted text-xs">
        Todo carro confirmado sem ficha entra aqui sozinho: a IA acha o manual do proprietário, lê os
        fluidos e localiza os itens na figura do cofre, e publica. O cron reprocessa a cada 15 min o
        que falhar (até 3 tentativas).
      </p>
      {message ? (
        <p role="status" className="text-accent text-sm">
          {message}
        </p>
      ) : null}
      {jobs.length === 0 ? (
        <p className="text-foreground text-sm">Nenhum carro processado ainda.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {jobs.map((j) => (
            <li
              key={j.id}
              className="border-border bg-surface-lowest/60 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3"
            >
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[j.status].className}`}
              >
                {STATUS[j.status].label}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-foreground-strong font-semibold">{j.title}</p>
                <p className="text-foreground-muted text-xs">
                  {j.layoutCode ?? "—"} · {j.attempts} tentativa(s) ·{" "}
                  {new Date(j.updatedAt).toLocaleString("pt-BR")}
                  {j.missing.length ? ` · sem dado: ${j.missing.join(", ")}` : ""}
                </p>
                {j.sourceUrl ? (
                  <a
                    href={j.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent inline-flex items-center gap-1 text-xs underline underline-offset-2"
                  >
                    {j.sourceTitle ?? "Fonte"}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
                {j.lastError && j.status !== "published" ? (
                  <p className="text-error mt-1 text-xs">{j.lastError}</p>
                ) : null}
              </div>
              {j.status === "failed" || j.status === "revoked" || j.status === "published" ? (
                <button
                  type="button"
                  disabled={pending}
                  className={buttonClasses("secondary")}
                  onClick={() => act(() => reprocessJob(j.id), "Reprocessando.")}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reprocessar
                </button>
              ) : null}
              {j.status === "published" ? (
                <button
                  type="button"
                  disabled={pending}
                  className={buttonClasses("secondary")}
                  onClick={() => {
                    if (confirm(`Tirar do ar os dados do ${j.title}? Nada é apagado.`)) {
                      act(() => revokeJob(j.id), "Revogado.");
                    }
                  }}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Revogar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
