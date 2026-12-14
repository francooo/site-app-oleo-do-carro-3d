import Groq from "groq-sdk";

// Groq é o provedor de IA do MVP (ver seção 6 do PRD) — uso restrito a
// normalização de texto e assistência de conteúdo/curadoria. Nunca é fonte
// de verdade sobre especificação de fluido: toda sugestão exige checagem
// manual contra a fonte original antes de publicar.
if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY não definida — configure .env.local (ver .env.example)");
}

export const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Configurável por env porque modelos hospedados na Groq mudam com alguma
// frequência — trocar o padrão aqui não deve exigir tocar no restante do
// código (mesmo racional de abstração de provedor da seção 6 do PRD).
export const CURATION_MODEL = process.env.GROQ_CURATION_MODEL ?? "openai/gpt-oss-120b";

// Curadoria automática. Busca: modelo com a ferramenta browser_search da
// Groq (o gpt-oss-120b estoura o limite de tokens por minuto com os
// resultados da busca; o 20b cabe). Visão: localiza os itens na figura do
// cofre. IDs conferidos na API de modelos da conta em dez/2026.
export const SEARCH_MODEL = process.env.GROQ_SEARCH_MODEL ?? "openai/gpt-oss-20b";
export const VISION_MODEL = process.env.GROQ_VISION_MODEL ?? "qwen/qwen3.8-27b";

/** Ferramenta de busca na web embutida na Groq (modelos gpt-oss). */
export function webSearchParams(model: string) {
  // Sistemas "groq/compound*" já buscam sozinhos; os demais precisam da ferramenta.
  return model.startsWith("groq/compound")
    ? {}
    : { tools: [{ type: "browser_search" }], tool_choice: "required", reasoning_effort: "low" };
}
