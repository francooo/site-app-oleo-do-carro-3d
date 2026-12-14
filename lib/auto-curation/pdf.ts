// Leitura do PDF do manual no servidor (unpdf = pdf.js sem DOM). O PDF não é
// guardado: só o texto das páginas úteis vai para a IA, e a figura do cofre
// é renderizada em memória só para a IA de visão (nunca é publicada).

/** Manuais têm centenas de páginas; acima disso, provavelmente não é manual de carro. */
const MAX_PAGES = 800;

export async function extractPagesText(bytes: Uint8Array): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  // pdf.js pode transferir o buffer: trabalha numa cópia.
  const pdf = await getDocumentProxy(bytes.slice());
  if (pdf.numPages > MAX_PAGES) throw new Error(`PDF com ${pdf.numPages} páginas`);
  const { text } = await extractText(pdf, { mergePages: false });
  return (Array.isArray(text) ? text : [text]).map((t) => t.replace(/\s+/g, " ").trim());
}

/** Página (1 = primeira) → JPEG em base64, para a IA de visão. */
export async function renderPageJpegBase64(bytes: Uint8Array, page: number): Promise<string> {
  const { renderPageAsImage } = await import("unpdf");
  const jpeg = await renderPageAsImage(bytes.slice(), page, {
    canvasImport: () => import("@napi-rs/canvas"),
    // ~1600 px de largura numa página A5/A4: legível e abaixo do limite de imagem da Groq.
    width: 1600,
    format: "jpeg",
    quality: 0.85,
  });
  return Buffer.from(jpeg).toString("base64");
}

/** Texto das páginas pedidas, marcado com o número da página (rastreabilidade). */
// ~12 mil caracteres ≈ 4 mil tokens: cabe no limite de 8 mil tokens/min do
// plano gratuito da Groq junto com a resposta.
export function pagesForPrompt(pages: readonly string[], wanted: readonly number[], maxChars = 12_000) {
  let out = "";
  for (const n of wanted) {
    const t = pages[n - 1];
    if (!t) continue;
    const block = `[página ${n}]\n${t}\n\n`;
    if (out.length + block.length > maxChars) break;
    out += block;
  }
  return out;
}
