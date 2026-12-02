import type { Interaction, Lead } from "@/types/db";
import { digits } from "./format";
import { mapsKey } from "./maps";
import { addDays } from "./format";

export const phoneKey = (p?: string | null) => { const d = digits(p); return d.length >= 8 ? d.slice(-8) : ""; };
export const normName = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Procura lead já existente com o mesmo telefone, link do Maps ou CNPJ. */
export function findDuplicate(leads: Lead[], c: { id?: string; phone?: string | null; maps_url?: string | null; cnpj?: string | null }) {
  const pk = phoneKey(c.phone); const mk = mapsKey(c.maps_url); const cj = digits(c.cnpj);
  for (const l of leads) {
    if (c.id && l.id === c.id) continue;
    if (pk && phoneKey(l.phone) === pk) return { lead: l, by: "telefone" as const };
    if (mk && mapsKey(l.maps_url) === mk) return { lead: l, by: "link do Maps" as const };
    if (cj.length === 14 && digits(l.cnpj) === cj) return { lead: l, by: "CNPJ" as const };
  }
  return null;
}

/** Padrão do CRM: próximo contato em 2 dias, às 10h. */
export const FOLLOWUP_DAYS = 2;
export function defaultFollowup(days = FOLLOWUP_DAYS, from = new Date()) { const d = addDays(from, days); d.setHours(10, 0, 0, 0); return d.toISOString(); }

/** Último contato registrado (mensagem, ligação ou e-mail). */
export function lastContactAt(lead: Lead, interactions: Interaction[]) {
  let t = 0;
  for (const i of interactions) if (i.lead_id === lead.id && ["whatsapp", "ligacao", "email"].includes(i.kind)) t = Math.max(t, new Date(i.created_at).getTime());
  return t || null;
}
export const STALE_DAYS = 5;
/** Lead parado: aberto, com retorno vencido ou sem nenhum contato há STALE_DAYS dias. */
export function staleInfo(lead: Lead, interactions: Interaction[], now = Date.now()) {
  if (["fechado", "perdido"].includes(lead.status)) return null;
  const last = lastContactAt(lead, interactions) ?? new Date(lead.created_at).getTime();
  const days = Math.floor((now - last) / 86400000);
  const overdue = lead.next_followup ? new Date(lead.next_followup).getTime() < now - 86400000 : false;
  if (overdue) return { days, reason: "retorno atrasado" };
  if (days >= STALE_DAYS) return { days, reason: `sem contato há ${days} dias` };
  return null;
}

export const siteLabel = (s?: Lead["site_check"] | null) => !s ? null : s.status === "sem_site" ? "Sem site" : s.status === "fraco" ? "Site fraco" : s.status === "fora_do_ar" ? "Site fora do ar" : "Site ok";

export const autoTags = (l: { site_check?: Lead["site_check"] | null; maps_url?: string | null }) => {
  const t: string[] = [];
  if (l.site_check?.status === "sem_site") t.push("sem-site");
  if (l.site_check && ["fraco", "fora_do_ar"].includes(l.site_check.status)) t.push("site-fraco");
  if (l.maps_url) t.push("google-maps");
  return t;
};
export const cleanTags = (arr: string[]) => [...new Set(arr.map((t) => t.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9à-ú-]/gi, "")).filter(Boolean))].slice(0, 12);

/** Semana de segunda a domingo. */
export function weekStart(now = new Date()) { const d = new Date(now); d.setHours(0, 0, 0, 0); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return d; }
export function weeklyPace(interactions: Interaction[], goal: number, now = new Date()) {
  const start = weekStart(now).getTime();
  const done = interactions.filter((i) => ["whatsapp", "ligacao", "email"].includes(i.kind) && new Date(i.created_at).getTime() >= start).length;
  const dow = (now.getDay() + 6) % 7; // 0 = segunda
  const frac = Math.min(1, (dow + (now.getHours() >= 12 ? 1 : 0.5)) / 6);
  const expected = Math.round(goal * frac);
  return { done, goal, expected, pct: goal ? Math.min(100, (done / goal) * 100) : 0, behind: goal ? Math.max(0, expected - done) : 0, left: Math.max(0, goal - done) };
}
