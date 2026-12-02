import { lookup } from "node:dns/promises";
import net from "node:net";

/** Bloqueia endereços privados/locais para evitar SSRF nas rotas que buscam URLs externas. */
function isPrivateIp(ip: string) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("protocolo inválido");
  if (u.username || u.password) throw new Error("credenciais na URL");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) throw new Error("host não permitido");
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error("host não permitido"); return u; }
  const addrs = await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("host não permitido");
  return u;
}

/** fetch com timeout, limite de tamanho e redirecionamentos validados um a um. */
export async function safeFetch(raw: string, opts: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number; headers?: Record<string, string>; hostAllow?: (h: string) => boolean } = {}) {
  const { timeoutMs = 8000, maxBytes = 600_000, maxRedirects = 5, headers = {}, hostAllow } = opts;
  let url = await assertPublicUrl(raw);
  const t0 = Date.now();
  for (let i = 0; i <= maxRedirects; i++) {
    if (hostAllow && !hostAllow(url.hostname)) throw new Error("host não permitido");
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": "Mozilla/5.0 (compatible; AnchorCRM/1.0)", "accept-language": "pt-BR,pt;q=0.9", ...headers } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = await assertPublicUrl(new URL(res.headers.get("location")!, url).toString());
      continue;
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = []; let size = 0;
    if (reader) {
      while (size < maxBytes) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); size += value.length; }
      reader.cancel().catch(() => {});
    }
    return { status: res.status, finalUrl: url.toString(), ms: Date.now() - t0, text: Buffer.concat(chunks).toString("utf8"), headers: res.headers };
  }
  throw new Error("redirecionamentos demais");
}
