"use client";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Confirm, Field, Modal } from "@/components/ui/kit";
import { CLIENT_STAGES, MAINTENANCE, PAYMENT_KINDS, serviceName } from "@/config/crm";
import { brl, fmtDateFull } from "@/lib/format";
import { useCRM } from "@/store/CRMProvider";
import type { PaymentKind } from "@/types/db";

export function ClientDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const crm = useCRM();
  const c = crm.clients.find((x) => x.id === id) ?? null;
  const pays = crm.payments.filter((p) => p.client_id === id).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  const [del, setDel] = useState(false);
  const [np, setNp] = useState({ kind: "extra" as PaymentKind, amount: "", due: "" });
  const paid = pays.filter((p) => p.paid_at).reduce((s, p) => s + Number(p.amount), 0);
  const final = pays.find((p) => p.kind === "final");
  const stageWarn = c && ["publicacao", "entregue"].includes(c.stage) && final && !final.paid_at;

  const addPay = async () => {
    const amount = Number(np.amount.replace(/\./g, "").replace(",", "."));
    if (!c || !amount) return;
    await crm.addPayment({ client_id: c.id, kind: np.kind, amount, due_date: np.due || null, paid_at: null, note: null });
    setNp({ kind: "extra", amount: "", due: "" });
  };
  const launchMonthly = async () => {
    if (!c || !c.maintenance_price) return;
    const d = new Date(); d.setMonth(d.getMonth() + 1);
    await crm.addPayment({ client_id: c.id, kind: "mensalidade", amount: c.maintenance_price, due_date: d.toISOString().slice(0, 10), paid_at: null, note: null });
  };

  return (
    <>
      <Modal open={!!c} onClose={onClose} title={c?.name ?? ""} side>
        {c && (
          <div className="space-y-6">
            <p className="text-[13px] text-mute">{c.company ?? "—"} · {serviceName(c.service)} · cliente desde {fmtDateFull(c.created_at)}</p>

            <div>
              <p className="label">Etapa do projeto</p>
              <div className="flex flex-wrap gap-1.5">{CLIENT_STAGES.map((s, i) => { const cur = CLIENT_STAGES.findIndex((x) => x.id === c.stage); return (
                <button key={s.id} onClick={() => crm.setStage(c.id, s.id)} className={`chip transition ${s.id === c.stage ? "border-fg bg-fg text-bg" : i < cur ? "border-fg/30 text-fg" : "hover:border-fg/40 hover:text-fg"}`}>{s.label}</button>); })}</div>
              {stageWarn && <p className="mt-2 text-[12.5px] text-warn">O pagamento final ainda não foi registrado.</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Valor do projeto (R$)"><input className="field" inputMode="decimal" defaultValue={c.total} key={c.total} onBlur={(e) => { const v = Number(e.target.value.replace(/\./g, "").replace(",", ".")); if (v && v !== c.total) crm.updateClient(c.id, { total: v }); }} /></Field>
              <Field label="Prazo de entrega"><input className="field" type="date" value={c.deadline ?? ""} onChange={(e) => crm.updateClient(c.id, { deadline: e.target.value || null })} /></Field>
              <Field label="Link do projeto" className="col-span-2"><div className="flex gap-2"><input className="field" placeholder="https://" defaultValue={c.project_url ?? ""} key={c.project_url} onBlur={(e) => e.target.value !== (c.project_url ?? "") && crm.updateClient(c.id, { project_url: e.target.value.trim() || null })} />{c.project_url && <a className="btn !px-2.5" href={c.project_url} target="_blank" rel="noreferrer" aria-label="Abrir projeto"><ExternalLink size={14} /></a>}</div></Field>
            </div>

            <div className="rounded-xl border border-edge p-4">
              <div className="flex items-center justify-between"><p className="text-[13.5px] font-medium">Manutenção mensal</p>
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-mute"><input type="checkbox" className="accent-[rgb(var(--fg))]" checked={c.maintenance_active} onChange={(e) => crm.updateClient(c.id, { maintenance_active: e.target.checked })} />Ativa</label></div>
              <div className="mt-3 flex gap-2">
                <select className="field" value={c.maintenance_plan ?? ""} onChange={(e) => { const m = MAINTENANCE.find((x) => x.id === e.target.value); crm.updateClient(c.id, { maintenance_plan: m?.id ?? null, maintenance_price: m?.price ?? 0 }); }}><option value="">Sem plano</option>{MAINTENANCE.map((m) => <option key={m.id} value={m.id}>{m.name} — {brl(m.price)}/mês</option>)}</select>
                <button className="btn shrink-0" disabled={!c.maintenance_price} onClick={launchMonthly}>Lançar mensalidade</button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between"><p className="label !mb-0">Pagamentos</p><p className="text-[12px] text-mute">{brl(paid)} recebidos de {brl(pays.reduce((s, p) => s + Number(p.amount), 0))}</p></div>
              <ul className="divide-y divide-edge rounded-lg border border-edge">
                {pays.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
                    <input type="checkbox" className="accent-[rgb(var(--fg))]" checked={!!p.paid_at} onChange={() => crm.togglePaid(p.id)} aria-label={`Marcar ${PAYMENT_KINDS[p.kind]} como pago`} />
                    <span className="min-w-0 flex-1"><span className={`block ${p.paid_at ? "text-mute line-through" : ""}`}>{PAYMENT_KINDS[p.kind]}</span><span className="block text-[11.5px] text-mute">{p.paid_at ? `Pago em ${fmtDateFull(p.paid_at)}` : p.due_date ? `Vence ${fmtDateFull(p.due_date)}` : "Sem vencimento"}</span></span>
                    <span className="font-medium tabular-nums">{brl(p.amount)}</span>
                    <button className="btn btn-ghost !h-7 !w-7 !px-0 hover:!text-bad" onClick={() => crm.deletePayment(p.id)} aria-label="Excluir pagamento"><Trash2 size={13} /></button>
                  </li>))}
                {pays.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-mute">Nenhum pagamento lançado.</li>}
              </ul>
              <div className="mt-2 flex gap-2">
                <select className="field !w-36" value={np.kind} onChange={(e) => setNp({ ...np, kind: e.target.value as PaymentKind })}>{Object.entries(PAYMENT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <input className="field" inputMode="decimal" placeholder="Valor" value={np.amount} onChange={(e) => setNp({ ...np, amount: e.target.value })} />
                <input className="field !w-40" type="date" value={np.due} onChange={(e) => setNp({ ...np, due: e.target.value })} aria-label="Vencimento" />
                <button className="btn" onClick={addPay} aria-label="Adicionar pagamento"><Plus size={15} /></button>
              </div>
            </div>

            <Field label="Observações"><textarea className="field min-h-[80px]" defaultValue={c.notes ?? ""} key={c.id} onBlur={(e) => e.target.value !== (c.notes ?? "") && crm.updateClient(c.id, { notes: e.target.value.trim() || null })} /></Field>
            <button className="btn btn-ghost !px-0 text-bad" onClick={() => setDel(true)}><Trash2 size={14} />Excluir cliente</button>
          </div>
        )}
      </Modal>
      <Confirm open={del} onClose={() => setDel(false)} title="Excluir cliente" text="O cliente e os pagamentos dele serão removidos. O lead de origem é mantido." onConfirm={async () => { if (c) { await crm.deleteClient(c.id); onClose(); } }} />
    </>
  );
}
