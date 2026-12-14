import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Download de URL vinda da IA (busca na web): pode apontar para qualquer
// lugar, então só HTTPS público, sem rede interna (SSRF), com tempo e
// tamanho limitados. Redirecionamentos são conferidos um a um.

const MAX_BYTES = 40 * 1024 * 1024;
const TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 4;

export class SafeFetchError extends Error {}

/** IP privado, loopback, link-local, CGNAT, multicast ou reservado. */
export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    v6.startsWith("fe8") ||
    v6.startsWith("fe9") ||
    v6.startsWith("fea") ||
    v6.startsWith("feb") ||
    v6.startsWith("ff")
  );
}

export async function assertPublicHttpsUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeFetchError("URL inválida");
  }
  if (url.protocol !== "https:") throw new SafeFetchError("só HTTPS");
  if (url.username || url.password) throw new SafeFetchError("URL com credenciais");
  if (url.port && url.port !== "443") throw new SafeFetchError("porta não permitida");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new SafeFetchError("host interno");
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new SafeFetchError("host em rede interna");
  }
  return url;
}

export type FetchedPdf = { url: string; bytes: Uint8Array; sha256: string };

/** Baixa um PDF público. Lança SafeFetchError se não for seguro ou não for PDF. */
export async function fetchPublicPdf(raw: string): Promise<FetchedPdf> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertPublicHttpsUrl(current);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": "FluidoFacil-Curadoria/1.0", accept: "application/pdf" },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new SafeFetchError("redirecionamento sem destino");
      current = new URL(location, url).toString();
      continue;
    }
    if (!res.ok || !res.body) throw new SafeFetchError(`HTTP ${res.status}`);
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES) throw new SafeFetchError("arquivo grande demais");

    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        throw new SafeFetchError("arquivo grande demais");
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
    // Assinatura do PDF, independente do content-type que o site manda.
    if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") {
      throw new SafeFetchError("não é PDF");
    }
    return {
      url: url.toString(),
      bytes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
  }
  throw new SafeFetchError("redirecionamentos demais");
}
