"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Client, ClientStage, Interaction, InteractionKind, Lead, LeadStatus, Payment, Proposal, Settings } from "@/types/db";
import { statusLabel, stageLabel } from "@/config/crm";
import { cleanTags, defaultFollowup, findDuplicate } from "@/lib/leadtools";

const DEFAULT_SETTINGS: Settings = { monthly_goal: 0, company_name: "Anchor Studio", company_whatsapp: "", company_email: "", company_site: "", proposal_validity_days: 7, weekly_contacts_goal: 20, saved_filters: [] };
type NewLead = Partial<Lead> & { name: string };

type Ctx = {
  ready: boolean; error: string | null; email: string | null;
  leads: Lead[]; interactions: Interaction[]; proposals: Proposal[]; clients: Client[]; payments: Payment[]; settings: Settings;
  addLead: (l: NewLead) => Promise<Lead | null>;
  addLeads: (l: NewLead[]) => Promise<{ added: number; duplicates: number }>;
  refresh: () => Promise<void>;
  updateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
  moveLead: (id: string, status: LeadStatus, lostReason?: string) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  logInteraction: (leadId: string, kind: InteractionKind, content: string) => Promise<void>;
  saveProposal: (p: Partial<Proposal> & { client_name: string }) => Promise<Proposal | null>;
  updateProposal: (id: string, patch: Partial<Proposal>) => Promise<void>;
  deleteProposal: (id: string) => Promise<void>;
  convertToClient: (leadId: string, opts?: { total?: number; maintenance_plan?: string | null; maintenance_price?: number }) => Promise<Client | null>;
  updateClient: (id: string, patch: Partial<Client>) => Promise<void>;
  setStage: (id: string, stage: ClientStage) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  addPayment: (p: Omit<Payment, "id" | "created_at">) => Promise<void>;
  togglePaid: (id: string) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  saveSettings: (s: Partial<Settings>) => Promise<void>;
  signOut: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useCRM = () => { const c = useContext(C); if (!c) throw new Error("CRMProvider ausente"); return c; };

const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function CRMProvider({ children }: { children: ReactNode }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const fail = useCallback((e: unknown, ctx: string) => { console.error(ctx, e); setError(`Não foi possível ${ctx}. Verifique a conexão e tente novamente.`); setTimeout(() => setError(null), 6000); }, []);

  const load = useCallback(async (silent = false) => {
    try {
      const { data: u } = await sb.auth.getUser();
      setEmail(u.user?.email ?? null);
      const [l, i, p, c, pay, s] = await Promise.all([
        sb.from("leads").select("*").order("created_at", { ascending: false }),
        sb.from("interactions").select("*").order("created_at", { ascending: false }),
        sb.from("proposals").select("*").order("created_at", { ascending: false }),
        sb.from("clients").select("*").order("created_at", { ascending: false }),
        sb.from("payments").select("*").order("created_at", { ascending: true }),
        sb.from("settings").select("*"),
      ]);
      const firstErr = [l, i, p, c, pay, s].find((r) => r.error);
      if (firstErr?.error) throw firstErr.error;
      const num = <T extends Record<string, unknown>>(o: T, keys: string[]) => { const r: Record<string, unknown> = { ...o }; keys.forEach((k) => { if (r[k] != null) r[k] = Number(r[k]); }); return r as T; };
      setLeads((l.data ?? []).map((x) => ({ ...num(x, ["value"]), tags: x.tags ?? [] })) as Lead[]);
      setInteractions((i.data ?? []) as Interaction[]);
      setProposals((p.data ?? []).map((x) => num(x, ["discount_value", "maintenance_price", "total"])) as Proposal[]);
      setClients((c.data ?? []).map((x) => num(x, ["total", "maintenance_price"])) as Client[]);
      setPayments((pay.data ?? []).map((x) => num(x, ["amount"])) as Payment[]);
      if (s.data?.[0]) setSettings({ ...DEFAULT_SETTINGS, ...num(s.data[0], ["monthly_goal", "weekly_contacts_goal"]), saved_filters: s.data[0].saved_filters ?? [] });
    } catch (e) { if (!silent) fail(e, "carregar os dados"); }
    setReady(true);
  }, [sb, fail]);

  useEffect(() => { load(); }, [load]);

  // Atualiza ao voltar para a aba (ex.: cliente aceitou uma proposta online ou chegou lead pelo site).
  useEffect(() => {
    let last = Date.now();
    const on = () => { if (document.visibilityState === "visible" && Date.now() - last > 30_000) { last = Date.now(); load(true); } };
    document.addEventListener("visibilitychange", on); window.addEventListener("focus", on);
    return () => { document.removeEventListener("visibilitychange", on); window.removeEventListener("focus", on); };
  }, [load]);
  const refresh = useCallback(() => load(true), [load]);

  const logInteraction = useCallback(async (leadId: string, kind: InteractionKind, content: string) => {
    const { data, error: e } = await sb.from("interactions").insert({ lead_id: leadId, kind, content }).select().single();
    if (e) return fail(e, "registrar a interação");
    setInteractions((x) => [data as Interaction, ...x]);
  }, [sb, fail]);

  const addLead: Ctx["addLead"] = useCallback(async (l) => {
    const closed = l.status === "fechado" || l.status === "perdido";
    const row = { status: "novo", priority: "media", value: 0, ...l, tags: cleanTags(l.tags ?? []), next_followup: l.next_followup === undefined && !closed ? defaultFollowup() : l.next_followup };
    const { data, error: e } = await sb.from("leads").insert(row).select().single();
    if (e) { fail(e, "salvar o lead"); return null; }
    const lead = { ...data, value: Number(data.value), tags: data.tags ?? [] } as Lead;
    setLeads((x) => [lead, ...x]);
    return lead;
  }, [sb, fail]);

  const addLeads: Ctx["addLeads"] = useCallback(async (rows) => {
    if (!rows.length) return { added: 0, duplicates: 0 };
    const seen: Lead[] = [...leads]; const fresh: NewLead[] = []; let duplicates = 0;
    for (const r of rows) {
      if (findDuplicate(seen, { phone: r.phone, maps_url: r.maps_url, cnpj: r.cnpj })) { duplicates++; continue; }
      fresh.push(r); seen.push(r as Lead);
    }
    if (!fresh.length) return { added: 0, duplicates };
    const { data, error: e } = await sb.from("leads").insert(fresh.map((r) => ({ status: "novo", priority: "media", value: 0, source: "Importação CSV", ...r, tags: cleanTags(r.tags ?? []), next_followup: r.next_followup ?? defaultFollowup() }))).select();
    if (e) { fail(e, "importar os leads"); return { added: 0, duplicates }; }
    setLeads((x) => [...(data as Lead[]).map((d) => ({ ...d, value: Number(d.value), tags: d.tags ?? [] })), ...x]);
    return { added: data.length, duplicates };
  }, [sb, fail, leads]);

  const updateLead: Ctx["updateLead"] = useCallback(async (id, patch) => {
    let prev: Lead | undefined;
    setLeads((x) => x.map((l) => { if (l.id === id) { prev = l; return { ...l, ...patch }; } return l; }));
    const { error: e } = await sb.from("leads").update(patch).eq("id", id);
    if (e) { if (prev) setLeads((x) => x.map((l) => (l.id === id ? prev! : l))); fail(e, "atualizar o lead"); }
  }, [sb, fail]);

  const moveLead: Ctx["moveLead"] = useCallback(async (id, status, lostReason) => {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.status === status) return;
    await updateLead(id, { status, ...(status === "perdido" ? { lost_reason: lostReason ?? null } : {}) });
    await logInteraction(id, "status", `${statusLabel(lead.status)} → ${statusLabel(status)}${lostReason ? ` (${lostReason})` : ""}`);
  }, [leads, updateLead, logInteraction]);

  const deleteLead: Ctx["deleteLead"] = useCallback(async (id) => {
    const { error: e } = await sb.from("leads").delete().eq("id", id);
    if (e) return fail(e, "excluir o lead");
    setLeads((x) => x.filter((l) => l.id !== id)); setInteractions((x) => x.filter((i) => i.lead_id !== id));
  }, [sb, fail]);

  const saveProposal: Ctx["saveProposal"] = useCallback(async (p) => {
    const { data, error: e } = await sb.from("proposals").insert(p).select().single();
    if (e) { fail(e, "salvar a proposta"); return null; }
    const row = { ...data, discount_value: Number(data.discount_value), maintenance_price: Number(data.maintenance_price), total: Number(data.total) } as Proposal;
    setProposals((x) => [row, ...x]);
    if (row.lead_id) logInteraction(row.lead_id, "nota", `Proposta nº ${row.number} criada`);
    return row;
  }, [sb, fail, logInteraction]);

  const updateProposal: Ctx["updateProposal"] = useCallback(async (id, patch) => {
    setProposals((x) => x.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    const { error: e } = await sb.from("proposals").update(patch).eq("id", id);
    if (e) fail(e, "atualizar a proposta");
  }, [sb, fail]);

  const deleteProposal: Ctx["deleteProposal"] = useCallback(async (id) => {
    const { error: e } = await sb.from("proposals").delete().eq("id", id);
    if (e) return fail(e, "excluir a proposta");
    setProposals((x) => x.filter((p) => p.id !== id));
  }, [sb, fail]);

  const convertToClient: Ctx["convertToClient"] = useCallback(async (leadId, opts) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return null;
    const existing = clients.find((c) => c.lead_id === leadId);
    if (existing) return existing;
    const total = opts?.total ?? lead.value ?? 0;
    const mPlan = opts?.maintenance_plan ?? null;
    const mPrice = opts?.maintenance_price ?? 0;
    const { data, error: e } = await sb.from("clients").insert({
      lead_id: lead.id, name: lead.name, company: lead.company, phone: lead.phone, email: lead.email, service: lead.service,
      total, maintenance_plan: mPlan, maintenance_price: mPrice, maintenance_active: false,
    }).select().single();
    if (e) { fail(e, "converter em cliente"); return null; }
    const client = { ...data, total: Number(data.total), maintenance_price: Number(data.maintenance_price) } as Client;
    const half = Math.round((total / 2) * 100) / 100;
    const { data: pays, error: pe } = await sb.from("payments").insert([
      { client_id: client.id, kind: "entrada", amount: half, due_date: ymd(new Date()) },
      { client_id: client.id, kind: "final", amount: Math.round((total - half) * 100) / 100 },
    ]).select();
    if (pe) fail(pe, "criar os pagamentos");
    setClients((x) => [client, ...x]);
    if (pays) setPayments((x) => [...x, ...(pays as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) }))]);
    if (lead.status !== "fechado") await updateLead(lead.id, { status: "fechado", next_followup: null });
    await logInteraction(lead.id, "status", "Convertido em cliente");
    return client;
  }, [leads, clients, sb, fail, updateLead, logInteraction]);

  const updateClient: Ctx["updateClient"] = useCallback(async (id, patch) => {
    setClients((x) => x.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    const { error: e } = await sb.from("clients").update(patch).eq("id", id);
    if (e) fail(e, "atualizar o cliente");
  }, [sb, fail]);

  const setStage: Ctx["setStage"] = useCallback(async (id, stage) => { await updateClient(id, { stage }); }, [updateClient]);

  const deleteClient: Ctx["deleteClient"] = useCallback(async (id) => {
    const { error: e } = await sb.from("clients").delete().eq("id", id);
    if (e) return fail(e, "excluir o cliente");
    setClients((x) => x.filter((c) => c.id !== id)); setPayments((x) => x.filter((p) => p.client_id !== id));
  }, [sb, fail]);

  const addPayment: Ctx["addPayment"] = useCallback(async (p) => {
    const { data, error: e } = await sb.from("payments").insert(p).select().single();
    if (e) return fail(e, "registrar o pagamento");
    setPayments((x) => [...x, { ...data, amount: Number(data.amount) } as Payment]);
  }, [sb, fail]);

  const togglePaid: Ctx["togglePaid"] = useCallback(async (id) => {
    const p = payments.find((x) => x.id === id); if (!p) return;
    const paid_at = p.paid_at ? null : new Date().toISOString();
    setPayments((x) => x.map((y) => (y.id === id ? { ...y, paid_at } : y)));
    const { error: e } = await sb.from("payments").update({ paid_at }).eq("id", id);
    if (e) { setPayments((x) => x.map((y) => (y.id === id ? p : y))); return fail(e, "atualizar o pagamento"); }
    const c = clients.find((x) => x.id === p.client_id);
    if (c && paid_at) {
      if (p.kind === "entrada" && c.stage === "aguardando_pagamento") await updateClient(c.id, { stage: "briefing" });
      if (p.kind === "final" && ["pagamento_final", "aprovacao"].includes(c.stage)) await updateClient(c.id, { stage: "publicacao" });
    }
  }, [payments, clients, sb, fail, updateClient]);

  const deletePayment: Ctx["deletePayment"] = useCallback(async (id) => {
    const { error: e } = await sb.from("payments").delete().eq("id", id);
    if (e) return fail(e, "excluir o pagamento");
    setPayments((x) => x.filter((p) => p.id !== id));
  }, [sb, fail]);

  const saveSettings: Ctx["saveSettings"] = useCallback(async (s) => {
    const next = { ...settings, ...s };
    setSettings(next);
    const { error: e } = await sb.from("settings").upsert({ ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (e) fail(e, "salvar as configurações");
  }, [settings, sb, fail]);

  const signOut = useCallback(async () => { await sb.auth.signOut(); window.location.href = "/login"; }, [sb]);

  const value: Ctx = { ready, error, email, leads, interactions, proposals, clients, payments, settings, addLead, addLeads, refresh, updateLead, moveLead, deleteLead, logInteraction, saveProposal, updateProposal, deleteProposal, convertToClient, updateClient, setStage, deleteClient, addPayment, togglePaid, deletePayment, saveSettings, signOut };
  return <C.Provider value={value}>{children}</C.Provider>;
}
export { stageLabel, addMonths };
