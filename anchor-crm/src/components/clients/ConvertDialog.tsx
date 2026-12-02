"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, Modal } from "@/components/ui/kit";
import { MAINTENANCE } from "@/config/crm";
import { brl } from "@/lib/format";
import { useCRM } from "@/store/CRMProvider";

/** Fechar uma negociação converte o lead em cliente e gera os pagamentos 50% + 50%. */
export function ConvertDialog({ leadId, onClose }: { leadId: string | null; onClose: () => void }) {
  const { leads, proposals, convertToClient } = useCRM();
  const router = useRouter();
  const lead = leads.find((l) => l.id === leadId);
  const prop = proposals.filter((p) => p.lead_id === leadId).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0];
  const [total, setTotal] = useState(""); const [plan, setPlan] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (lead) { setTotal(String(prop?.total ?? lead.value ?? "")); setPlan(prop?.maintenance_plan ?? ""); } }, [lead?.id, prop?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = Number(String(total).replace(/\./g, "").replace(",", ".")) || 0;

  async function go() {
    if (!lead) return; setBusy(true);
    const c = await convertToClient(lead.id, { total: t, maintenance_plan: plan || null, maintenance_price: MAINTENANCE.find((m) => m.id === plan)?.price ?? 0 });
    if (c && prop && prop.status !== "aceita") { /* proposta aceita é marcada na tela de propostas */ }
    setBusy(false); onClose(); if (c) router.push(`/clients?open=${c.id}`);
  }

  return (
    <Modal open={!!lead} onClose={onClose} title="Fechar negócio e converter em cliente">
      {lead && (
        <div className="space-y-4">
          <p className="text-[13.5px] leading-relaxed text-mute"><b className="text-fg">{lead.name}</b> vira cliente e o projeto entra em “Aguardando pagamento inicial”. Serão criados dois pagamentos: 50% na contratação e 50% antes da publicação.</p>
          <Field label="Valor total do projeto (R$)"><input className="field" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
          <Field label="Plano de manutenção (opcional)"><select className="field" value={plan} onChange={(e) => setPlan(e.target.value)}><option value="">Sem manutenção</option>{MAINTENANCE.map((m) => <option key={m.id} value={m.id}>{m.name} — {brl(m.price)}/mês</option>)}</select></Field>
          <div className="rounded-lg border border-edge p-3 text-[13px]"><div className="flex justify-between"><span className="text-mute">Entrada (50%)</span><b>{brl(t / 2)}</b></div><div className="mt-1 flex justify-between"><span className="text-mute">Final (50%)</span><b>{brl(t / 2)}</b></div></div>
          <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" disabled={busy || t <= 0} onClick={go}>{busy ? "Convertendo…" : "Converter em cliente"}</button></div>
        </div>
      )}
    </Modal>
  );
}
