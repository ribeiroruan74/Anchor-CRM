"use client";
import { Plus, Kanban } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConvertDialog } from "@/components/clients/ConvertDialog";
import { LeadDrawer } from "@/components/leads/LeadDrawer";
import { Board } from "@/components/pipeline/Board";
import { Empty, Field, Modal, PageHeader } from "@/components/ui/kit";
import { useCRM } from "@/store/CRMProvider";
import type { LeadStatus } from "@/types/db";

export default function Pipeline() {
  const crm = useCRM();
  const [selected, setSelected] = useState<string | null>(null);
  const [closing, setClosing] = useState<string | null>(null);
  const [losing, setLosing] = useState<string | null>(null); const [reason, setReason] = useState("");

  function onMove(id: string, to: LeadStatus) {
    const l = crm.leads.find((x) => x.id === id); if (!l || l.status === to) return;
    if (to === "fechado") return setClosing(id);
    if (to === "perdido") { setReason(""); return setLosing(id); }
    crm.moveLead(id, to);
  }
  return (
    <>
      <PageHeader title="Pipeline" subtitle="Arraste os cards entre as etapas." actions={<Link href="/leads?new=1" className="btn btn-primary"><Plus size={15} />Novo lead</Link>} />
      {crm.leads.length === 0 ? <Empty icon={<Kanban size={18} />} title="O pipeline está vazio" text="Os leads aparecem aqui por etapa assim que forem cadastrados ou chegarem pelo site." action={<Link href="/leads?new=1" className="btn btn-primary">Cadastrar lead</Link>} />
        : <Board leads={crm.leads} onMove={onMove} onOpen={setSelected} />}
      <LeadDrawer id={selected} onClose={() => setSelected(null)} />
      <ConvertDialog leadId={closing} onClose={() => setClosing(null)} />
      <Modal open={!!losing} onClose={() => setLosing(null)} title="Marcar como perdido">
        <Field label="Motivo (opcional)"><input className="field" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: sem orçamento, escolheu outro fornecedor" onKeyDown={(e) => { if (e.key === "Enter" && losing) { crm.moveLead(losing, "perdido", reason.trim() || undefined); setLosing(null); } }} /></Field>
        <div className="mt-5 flex justify-end gap-2"><button className="btn" onClick={() => setLosing(null)}>Cancelar</button><button className="btn btn-primary" onClick={() => { if (losing) crm.moveLead(losing, "perdido", reason.trim() || undefined); setLosing(null); }}>Confirmar</button></div>
      </Modal>
    </>
  );
}
