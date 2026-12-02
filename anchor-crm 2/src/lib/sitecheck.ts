import { safeFetch } from "./netsafe";
import type { SiteCheck } from "@/types/db";

const SOCIAL = /(^|\.)(instagram\.com|facebook\.com|fb\.com|linktr\.ee|linktree\.com|bio\.link|beacons\.ai|taplink\.cc|linkin\.bio|wa\.me|whatsapp\.com|tiktok\.com|youtube\.com|ifood\.com\.br|goo\.gl|google\.com|g\.page|canva\.site)$/i;

export function normalizeUrl(raw: string) { const t = raw.trim(); return /^https?:\/\//i.test(t) ? t : `https://${t}`; }

export async function checkSite(raw?: string | null): Promise<SiteCheck> {
  const checked_at = new Date().toISOString();
  if (!raw || !raw.trim()) return { status: "sem_site", score: 0, reasons: ["não tem site próprio"], checked_at };
  let url = normalizeUrl(raw);
  let host = "";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return { status: "fora_do_ar", score: 0, reasons: ["o endereço do site parece inválido"], checked_at, url }; }
  if (SOCIAL.test(host)) return { status: "sem_site", score: 10, reasons: ["usa só rede social ou link na bio, sem site próprio"], checked_at, url };

  let res: Awaited<ReturnType<typeof safeFetch>> | null = null;
  let httpFallback = false;
  try { res = await safeFetch(url, { timeoutMs: 9000 }); }
  catch {
    if (url.startsWith("https://") && !/^https?:\/\//i.test(raw.trim())) {
      try { res = await safeFetch(url.replace("https://", "http://"), { timeoutMs: 9000 }); httpFallback = true; } catch { /* abaixo */ }
    }
  }
  if (!res || res.status >= 500 || res.status === 404 || res.status === 410) return { status: "fora_do_ar", score: 5, reasons: ["o site não abre ou está fora do ar"], checked_at, url };

  const html = res.text; const lower = html.toLowerCase();
  const reasons: { t: string; w: number }[] = [];
  const finalHttps = res.finalUrl.startsWith("https://") && !httpFallback;
  if (!finalHttps) reasons.push({ t: "não tem HTTPS (aparece como “não seguro”)", w: 20 });
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) reasons.push({ t: "não é adaptado ao celular", w: 30 });
  if (res.ms > 3500) reasons.push({ t: "demora para abrir", w: 15 });
  if (!/<title[^>]*>\s*[^<]{4,}/i.test(html)) reasons.push({ t: "não tem título para o Google", w: 8 });
  if (!/<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}/i.test(html)) reasons.push({ t: "não tem descrição para aparecer bem no Google", w: 6 });
  if (!/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|href=["']tel:|whatsapp)/i.test(lower)) reasons.push({ t: "não tem botão de WhatsApp", w: 15 });
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (text.length < 600) reasons.push({ t: "tem pouquíssimo conteúdo", w: 12 });
  const years = [...text.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d{2})/gi)].map((m) => Number(m[1]));
  if (years.length && Math.max(...years) <= new Date().getFullYear() - 3) reasons.push({ t: "parece desatualizado", w: 10 });
  if (/under construction|em construção|site em manutenção|coming soon/i.test(text.slice(0, 4000))) reasons.push({ t: "está em construção", w: 25 });
  if (/<(marquee|blink|font)\b|swfobject|<embed[^>]+\.swf/i.test(lower)) reasons.push({ t: "usa um visual muito antigo", w: 15 });

  const score = Math.max(0, 100 - reasons.reduce((s, r) => s + r.w, 0));
  reasons.sort((a, b) => b.w - a.w);
  return { status: score >= 70 ? "ok" : "fraco", score, reasons: reasons.map((r) => r.t), checked_at, url: res.finalUrl };
}
