import type { NextRequest } from "next/server";
import { assertPublicUrl } from "@/lib/netsafe";
import { isMapsHost, parseMapsUrl } from "@/lib/maps";
import { bad, ok } from "../_util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const UA = "AnchorCRM/1.0 (gestao comercial privada)";

/** Segue os redirecionamentos do link curto (maps.app.goo.gl) até achar a URL completa do lugar. Não baixa o HTML do Google. */
async function resolve(raw: string) {
  let url = raw.trim(); if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  for (let i = 0; i < 6; i++) {
    const u = await assertPublicUrl(url);
    if (!isMapsHost(u.hostname) && u.hostname !== "consent.google.com") throw new Error("link não é do Google Maps");
    const cont = u.hostname === "consent.google.com" ? u.searchParams.get("continue") : null;
    if (cont) { url = cont; continue; }
    const p = parseMapsUrl(u.toString());
    if (p && p.name && p.lat != null) return u.toString();
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (compatible; AnchorCRM/1.0)", "accept-language": "pt-BR,pt;q=0.9" } });
    res.body?.cancel().catch(() => {});
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) { url = new URL(loc, u).toString(); continue; }
    return u.toString();
  }
  throw new Error("redirecionamentos demais");
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function reverse(lat: number, lng: number) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=pt-BR&lat=${lat}&lon=${lng}`, { signal: AbortSignal.timeout(6000), headers: { "user-agent": UA } });
    if (!r.ok) return null;
    const d = await r.json() as { display_name?: string; address?: Record<string, string> };
    const a = d.address ?? {};
    const street = [a.road, a.house_number].filter(Boolean).join(", ");
    const area = [a.suburb || a.neighbourhood, a.city || a.town || a.village || a.municipality, a.state].filter(Boolean).join(" · ");
    return [street, area].filter(Boolean).join(" · ") || d.display_name || null;
  } catch { return null; }
}

/** Busca no OpenStreetMap (gratuito) um estabelecimento com o mesmo nome perto do ponto, para trazer telefone/site quando existirem. */
async function osmNearby(name: string, lat: number, lng: number) {
  try {
    const q = `[out:json][timeout:8];(node(around:80,${lat},${lng})["name"];way(around:80,${lat},${lng})["name"];);out tags 30;`;
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(9000), headers: { "user-agent": UA } });
    if (!r.ok) return null;
    const d = await r.json() as { elements?: { tags?: Record<string, string> }[] };
    const n = norm(name); if (!n) return null;
    const hit = (d.elements ?? []).map((e) => e.tags ?? {}).find((t) => { const m = norm(t.name ?? ""); return m && (m.includes(n) || n.includes(m)); });
    if (!hit) return null;
    return {
      phone: hit.phone || hit["contact:phone"] || hit["contact:whatsapp"] || null,
      website: hit.website || hit["contact:website"] || null,
      instagram: hit["contact:instagram"] || null,
    };
  } catch { return null; }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { url?: string } | null;
  const raw = typeof body?.url === "string" ? body.url.slice(0, 600) : "";
  if (!raw.trim()) return bad("Cole o link do Google Maps.");
  let finalUrl: string;
  try { finalUrl = await resolve(raw); } catch (e) { return bad(e instanceof Error && e.message.includes("Maps") ? "Esse link não é do Google Maps." : "Não consegui abrir esse link. Confira se ele está completo.", 422); }
  const p = parseMapsUrl(finalUrl);
  if (!p || (!p.name && p.lat == null)) return bad("Não encontrei o nome do lugar nesse link. No Maps, abra o negócio e use Compartilhar → Copiar link.", 422);

  const [address, osm] = await Promise.all([
    p.lat != null && p.lng != null ? reverse(p.lat, p.lng) : null,
    p.name && p.lat != null && p.lng != null ? osmNearby(p.name, p.lat, p.lng) : null,
  ]);
  const found = { phone: !!osm?.phone, website: !!osm?.website, address: !!address };
  return ok({ name: p.name, lat: p.lat, lng: p.lng, maps_url: finalUrl, address, phone: osm?.phone ?? null, website: osm?.website ?? null, instagram: osm?.instagram ?? null, found });
}
