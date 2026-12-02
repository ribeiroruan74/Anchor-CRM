/** Extração de dados a partir de links do Google Maps (sem chave de API). Funciona só com texto: nenhuma chamada de rede aqui. */
export type MapsInfo = { name: string; lat: number | null; lng: number | null; url: string };

const clean = (s: string) => { try { s = decodeURIComponent(s.replace(/\+/g, " ")); } catch { /* mantém */ } return s.replace(/\s+/g, " ").trim(); };

export const isMapsHost = (h: string) => /(^|\.)(google\.[a-z.]+|goo\.gl|g\.co|maps\.app\.goo\.gl)$/i.test(h) || h === "maps.app.goo.gl";

export function parseMapsUrl(raw: string): MapsInfo | null {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`); } catch { return null; }
  if (!isMapsHost(u.hostname)) return null;
  const path = u.pathname;
  let name = "";
  const place = path.match(/\/maps\/place\/([^/@]+)/);
  if (place) name = clean(place[1]);
  if (!name) { const q = u.searchParams.get("q") || u.searchParams.get("query"); if (q && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(q.trim())) name = clean(q); }
  if (!name) { const s = path.match(/\/maps\/search\/([^/@]+)/); if (s) name = clean(s[1]); }
  let lat: number | null = null, lng: number | null = null;
  const d = (u.pathname + u.search + u.hash).match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (d) { lat = Number(d[1]); lng = Number(d[2]); }
  else { const at = path.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/); if (at) { lat = Number(at[1]); lng = Number(at[2]); } }
  if (lat == null) { const q = u.searchParams.get("q") || u.searchParams.get("query") || u.searchParams.get("ll"); const m = q?.match(/^(-?\d+\.\d+),\s*(-?\d+\.\d+)$/); if (m) { lat = Number(m[1]); lng = Number(m[2]); } }
  if (!name && lat == null) return null;
  return { name, lat, lng, url: u.toString() };
}

/** Chave estável para detectar o mesmo local em links diferentes. */
export function mapsKey(raw?: string | null): string | null {
  if (!raw) return null;
  const p = parseMapsUrl(raw);
  if (p && p.lat != null && p.lng != null) return `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
  if (p?.name) return `n:${p.name.toLowerCase()}`;
  return raw.trim().toLowerCase().replace(/[?#].*$/, "");
}
