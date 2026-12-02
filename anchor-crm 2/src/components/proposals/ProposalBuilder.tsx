"use client";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Field, Modal } from "@/components/ui/kit";
import { EXTRAS, MAINTENANCE, SERVICES } from "@/config/crm";
import { brl } from "@/lib/format";
import { useCRM } from "@/store/CRMProvider";
import type { Proposal, ProposalItem } from "@/types/db";

const EXPRESS = "entrega-expressa";
const num = (v: string) => Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;

export function ProposalBuilder({ open, onClose, leadId, edit, onSaved }: { open: boolean; onClose: () => void; leadId?: string | null; edit?: Proposal | null; onSaved?: (p: Proposal) => void }) {
  const crm = useCRM();
  const [lead, setLead] = useState(""); const [name, setName] = useState(""); const [company, setCompany] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [extras, setExtras] = useState<Record<string, number>>({});
  const [custom, setCustom] = useState<{ name: string; price: string }[]>([]);
  const [express, setExpress] = useState(false);
  const [dType, setDType] = useState<"valor" | "percentual">("valor"); const [dVal, setDVal] = useState("");
  const [plan, setPlan] = useState(""); const [valid, setValid] = useState(""); const [notes, setNotes] = useState(""); const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (edit) {
      setLead(edit.lead_id ?? ""); setName(edit.client_name); setCompany(edit.client_company ?? "");
      setServices(edit.items.filter((i) => i.kind === "service").map((i) => i.ref));
      const ex: Record<string, number> = {}; const cu: { name: string; price: string }[] = [];
      edit.items.filter((i) => i.kind === "extra" && i.ref !== EXPRESS).forEach((i) => (EXTRAS.some((e) => e.id === i.ref) ? (ex[i.ref] = i.qty) : cu.push({ name: i.name, price: String(i.price) })));
      setExtras(ex); setCustom(cu); setExpress(edit.items.some((i) => i.ref === EXPRESS));
      setDType(edit.discount_type); setDVal(edit.discount_value ? String(edit.discount_value) : ""); setPlan(edit.maintenance_plan ?? ""); setValid(edit.valid_until ?? ""); setNotes(edit.notes ?? "");
    } else {
      const l = crm.leads.find((x) => x.id === leadId);
      setLead(l?.id ?? ""); setName(l?.name ?? ""); setCompany(l?.company ?? ""); setServices(l?.service ? [l.service] : []);
      setExtras({}); setCustom([]); setExpress(false); setDType("valor"); setDVal(""); setPlan(""); setNotes("");
      const d = new Date(); d.setDate(d.getDate() + (crm.settings.proposal_validity_days || 7)); setValid(d.toISOString().slice(0, 10));
    }
  }, [open, edit, leadId]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const out: ProposalItem[] = [];
    services.forEach((id) => { const s = SERVICES.find((x) => x.id === id); if (s) out.push({ kind: "service", ref: s.id, name: s.name, price: s.price, qty: 1 }); });
    Object.entries(extras).forEach(([id, q]) => { const e = EXTRAS.find((x) => x.id === id); if (e && q > 0) out.push({ kind: "extra", ref: e.id, name: e.name, price: e.price, qty: q }); });
    custom.forEach((c, i) => { if (c.name.trim() && num(c.price) > 0) out.push({ kind: "extra", ref: `custom-${i}`, name: c.name.trim(), price: num(c.price), qty: 1 }); });
    if (express) { const sub = out.reduce((t, i) => t + i.price * i.qty, 0); if (sub > 0) out.push({ kind: "extra", ref: EXPRESS, name: "Entrega expressa (+30%)", price: Math.round(sub * 0.3 * 100) / 100, qty: 1 }); }
    return out;
  }, [services, extras, custom, express]);
  const subtotal = items.reduce((t, i) => t + i.price * i.qty, 0);
  const discount = Math.min(subtotal, dType === "percentual" ? (subtotal * num(dVal)) / 100 : num(dVal));
  const total = Math.max(0, subtotal - discount);
  const mPrice = MAINTENANCE.find((m) => m.id === plan)?.price ?? 0;

  const pickLead = (id: string) => { setLead(id); const l = crm.leads.find((x) => x.id === id); if (l) { setName(l.name); setCompany(l.company ?? ""); if (l.service && !services.length) setServices([l.service]); } };
  const toggle = (id: string) => setServices((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function save() {
    if (name.trim().length < 2 || items.length === 0) return;
    setBusy(true);
    const body = { lead_id: lead || null, client_name: name.trim(), client_company: company.trim() || null, items, discount_type: dType, discount_value: num(dVal), maintenance_plan: plan || null, maintenance_price: mPrice, total, valid_until: valid || null, notes: notes.trim() || null };
    if (edit) { await crm.updateProposal(edit.id, body); onSaved?.({ ...edit, ...body } as Proposal); }
    else { const p = await crm.saveProposal(body); if (p) onSaved?.(p); }
    setBusy(false); onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={edit ? `Editar proposta nº ${edit.number}` : "Nova proposta"} wide>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Lead (opcional)" className="sm:col-span-2"><select className="field" value={lead} onChange={(e) => pickLead(e.target.value)}><option value="">Sem lead vinculado</option>{crm.leads.map((l) => <option key={l.id} value={l.id}>{l.name}{l.company ? ` — ${l.company}` : ""}</option>)}</select></Field>
          <Field label="Nome do cliente *"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Empresa"><input className="field" value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
        </div>

        <div><p className="label">Serviços (tabela Anchor)</p>
          <div className="grid gap-1.5 sm:grid-cols-2">{SERVICES.map((s) => (
            <label key={s.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-[13px] transition ${services.includes(s.id) ? "border-fg/50 bg-fg/[.04]" : "border-edge hover:border-fg/25"}`}>
              <span className="flex items-center gap-2.5"><input type="checkbox" className="accent-[rgb(var(--fg))]" checked={services.includes(s.id)} onChange={() => toggle(s.id)} />{s.name}</span><span className="tabular-nums text-mute">{brl(s.price)}</span>
            </label>))}</div></div>

        <div><p className="label">Serviços extras</p>
          <div className="grid gap-1.5 sm:grid-cols-2">{EXTRAS.map((e) => { const q = extras[e.id] ?? 0; return (
            <div key={e.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-[13px] ${q ? "border-fg/50 bg-fg/[.04]" : "border-edge"}`}>
              <span>{e.name}<span className="ml-2 tabular-nums text-mute">{brl(e.price)}</span></span>
              <span className="flex items-center gap-1"><button type="button" className="btn btn-ghost !h-6 !w-6 !px-0" onClick={() => setExtras((x) => ({ ...x, [e.id]: Math.max(0, q - 1) }))} aria-label={`Menos ${e.name}`}>−</button><span className="w-4 text-center tabular-nums">{q}</span><button type="button" className="btn btn-ghost !h-6 !w-6 !px-0" onClick={() => setExtras((x) => ({ ...x, [e.id]: q + 1 }))} aria-label={`Mais ${e.name}`}>+</button></span>
            </div>); })}
            <label className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] ${express ? "border-fg/50 bg-fg/[.04]" : "border-edge"}`}><input type="checkbox" className="accent-[rgb(var(--fg))]" checked={express} onChange={(e) => setExpress(e.target.checked)} />Entrega expressa <span className="text-mute">(+30%)</span></label>
          </div>
          {custom.map((c, i) => (
            <div key={i} className="mt-2 flex gap-2"><input className="field" placeholder="Serviço personalizado" value={c.name} onChange={(e) => setCustom((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} /><input className="field !w-32" inputMode="decimal" placeholder="Valor" value={c.price} onChange={(e) => setCustom((x) => x.map((y, j) => (j === i ? { ...y, price: e.target.value } : y)))} /><button type="button" className="btn btn-ghost !px-2.5" onClick={() => setCustom((x) => x.filter((_, j) => j !== i))} aria-label="Remover"><Trash2 size={14} /></button></div>))}
          <button type="button" className="btn btn-ghost mt-2 !px-2" onClick={() => setCustom((x) => [...x, { name: "", price: "" }])}><Plus size={14} />Adicionar item personalizado</button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Desconto"><div className="flex gap-2"><select className="field !w-24" value={dType} onChange={(e) => setDType(e.target.value as never)}><option value="valor">R$</option><option value="percentual">%</option></select><input className="field" inputMode="decimal" placeholder="0" value={dVal} onChange={(e) => setDVal(e.target.value)} /></div></Field>
          <Field label="Plano de manutenção"><select className="field" value={plan} onChange={(e) => setPlan(e.target.value)}><option value="">Sem manutenção</option>{MAINTENANCE.map((m) => <option key={m.id} value={m.id}>{m.name} — {brl(m.price)}/mês</option>)}</select></Field>
          <Field label="Válida até"><input className="field" type="date" value={valid} onChange={(e) => setValid(e.target.value)} /></Field>
          <Field label="Observações" className="sm:col-span-2"><textarea className="field min-h-[72px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Prazo estimado, escopo, condições…" /></Field>
        </div>

        <div className="rounded-xl border border-edge bg-fg/[.025] p-4 text-[13px]">
          <div className="flex justify-between"><span className="text-mute">Subtotal</span><span className="tabular-nums">{brl(subtotal)}</span></div>
          {discount > 0 && <div className="mt-1 flex justify-between"><span className="text-mute">Desconto</span><span className="tabular-nums">− {brl(discount)}</span></div>}
          <div className="mt-2 flex items-baseline justify-between border-t border-edge pt-2"><span className="font-medium">Total do projeto</span><span className="text-[20px] font-semibold tabular-nums" data-testid="prop-total">{brl(total)}</span></div>
          <p className="mt-1 text-[12px] text-mute">50% na contratação ({brl(total / 2)}) + 50% antes da publicação ({brl(total / 2)}){mPrice ? ` · manutenção ${brl(mPrice)}/mês` : ""}</p>
        </div>

        <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" disabled={busy || name.trim().length < 2 || items.length === 0} onClick={save}>{busy ? "Salvando…" : edit ? "Salvar alterações" : "Criar proposta"}</button></div>
      </div>
    </Modal>
  );
}
