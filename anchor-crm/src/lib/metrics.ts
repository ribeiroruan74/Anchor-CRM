import type { Client, Lead, Payment, Settings } from "@/types/db";
import { addDays, endOfDay, monthKey, startOfDay } from "./format";

export type Data = { leads: Lead[]; clients: Client[]; payments: Payment[]; settings: Settings };

export function computeMetrics(d: Data) {
  const now = new Date();
  const week = addDays(now, -7).getTime();
  const open = d.leads.filter((l) => !["fechado", "perdido"].includes(l.status));
  const negotiating = d.leads.filter((l) => l.status === "negociacao" || l.status === "proposta");
  const today = endOfDay().getTime();
  const pendingFollow = open.filter((l) => l.next_followup && new Date(l.next_followup).getTime() <= today);
  const mk = monthKey(now);
  const paid = d.payments.filter((p) => p.paid_at);
  const pend = d.payments.filter((p) => !p.paid_at);
  const realizedMonth = paid.filter((p) => monthKey(p.paid_at!) === mk).reduce((s, p) => s + Number(p.amount), 0);
  const realizedTotal = paid.reduce((s, p) => s + Number(p.amount), 0);
  const mrr = d.clients.filter((c) => c.maintenance_active).reduce((s, c) => s + Number(c.maintenance_price), 0);
  const pendingPay = pend.reduce((s, p) => s + Number(p.amount), 0);
  const pendingMonth = pend.filter((p) => p.due_date && monthKey(p.due_date) === mk).reduce((s, p) => s + Number(p.amount), 0);
  const pipelineValue = negotiating.reduce((s, l) => s + Number(l.value), 0);
  return {
    totalLeads: d.leads.length,
    newLeads: d.leads.filter((l) => new Date(l.created_at).getTime() >= week).length,
    negotiating: negotiating.length,
    pipelineValue,
    pendingFollow: pendingFollow.length,
    clients: d.clients.length,
    conversion: d.leads.length ? (d.clients.length / d.leads.length) * 100 : 0,
    forecast: pendingPay + pipelineValue,
    pendingPay, pendingMonth,
    realizedMonth, realizedTotal, mrr,
    goal: Number(d.settings.monthly_goal) || 0,
    goalPct: d.settings.monthly_goal ? Math.min(100, (realizedMonth / Number(d.settings.monthly_goal)) * 100) : 0,
  };
}

/** Últimos N meses: leads criados, clientes conquistados e receita recebida. */
export function monthlySeries(d: Data, n = 6) {
  const out: { key: string; leads: number; clients: number; revenue: number }[] = [];
  const base = new Date(); base.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(base.getFullYear(), base.getMonth() - i, 1);
    out.push({ key: monthKey(m), leads: 0, clients: 0, revenue: 0 });
  }
  const idx = new Map(out.map((o, i) => [o.key, i]));
  d.leads.forEach((l) => { const i = idx.get(monthKey(l.created_at)); if (i !== undefined) out[i].leads++; });
  d.clients.forEach((c) => { const i = idx.get(monthKey(c.created_at)); if (i !== undefined) out[i].clients++; });
  d.payments.forEach((p) => { if (p.paid_at) { const i = idx.get(monthKey(p.paid_at)); if (i !== undefined) out[i].revenue += Number(p.amount); } });
  return out;
}

export const isOverdue = (iso?: string | null) => !!iso && new Date(iso).getTime() < startOfDay().getTime();
export const isToday = (iso?: string | null) => { if (!iso) return false; const t = new Date(iso).getTime(); return t >= startOfDay().getTime() && t <= endOfDay().getTime(); };
