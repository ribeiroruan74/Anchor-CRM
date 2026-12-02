"use client";
import { Briefcase, Globe, Instagram, Mail, MapPin, MessageCircle, Pencil, Phone, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Confirm, Modal } from "@/components/ui/kit";
import { INSTAGRAM_URL, KINDS, STATUSES, serviceName, statusLabel } from "@/config/crm";
import { brl, fmtDateTime } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { useCRM } from "@/store/CRMProvider";
import type { InteractionKind } from "@/types/db";
import { LeadForm, SiteBadge } from "./LeadForm";
import { staleInfo } from "@/lib/leadtools";
import { ConvertDialog } from "@/components/clients/ConvertDialog";
import Link from "next/link";

export function LeadDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const crm = useCRM();
  const lead = crm.leads.find((l) => l.id === id) ?? null;
  const [edit, setEdit] = useState(false); const [del, setDel] = useState(false); const [convert, setConvert] = useState(false);
  const [kind, setKind] = useState<InteractionKind>("nota"); const [text, setText] = useState("");
  const history = useMemo(() => crm.interactions.filter((i) => i.lead_id === id), [crm.interactions, id]);
  const client = crm.clients.find((c) => c.lead_id === id);
  const proposals = crm.proposals.filter((p) => p.lead_id === id);

  const move = async (status: string) => {
    if (!lead) return;
    if (status === "fechado") return setConvert(true);
    let reason: string | undefined;
    if (status === "perdido") reason = window.prompt("Motivo da perda (opcional):") ?? undefined;
    await crm.moveLead(lead.id, status as never, reason);
  };

  return (
    <>
      <Modal open={!!lead && !edit} onClose={onClose} title={lead?.name ?? ""} side>
        {lead && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <select className="field !h-8 !w-auto !text-[12.5px]" value={lead.status} onChange={(e) => move(e.target.value)} aria-label="Status">{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              <span className="chip">Prioridade {lead.priority}</span>
              <SiteBadge s={lead.site_check} />
              {staleInfo(lead, crm.interactions) && <span className="chip border-bad/40 text-bad">Parado</span>}
              <div className="ml-auto flex gap-1"><button className="btn btn-ghost !h-8 !w-8 !px-0" onClick={() => setEdit(true)} aria-label="Editar"><Pencil size={15} /></button><button className="btn btn-ghost !h-8 !w-8 !px-0 hover:!text-bad" onClick={() => setDel(true)} aria-label="Excluir"><Trash2 size={15} /></button></div>
            </div>

            {(lead.tags?.length ?? 0) > 0 && <div className="flex flex-wrap gap-1.5">{lead.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
            {lead.site_check && lead.site_check.status !== "ok" && lead.site_check.reasons.length > 0 && <p className="text-[12.5px] text-mute">Site: {lead.site_check.reasons.slice(0, 3).join(" · ")}.</p>}

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
              {[["Empresa", lead.company], ["Segmento", lead.segment], ["Origem", lead.source], ["Serviço", lead.service ? serviceName(lead.service) : null], ["Valor estimado", lead.value ? brl(lead.value) : null], ["Endereço", lead.address], ["CNPJ", lead.cnpj ? lead.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : null], ["Próximo follow-up", lead.next_followup ? fmtDateTime(lead.next_followup) : null]].map(([k, v]) => (
                <div key={k as string}><dt className="text-[11.5px] text-mute">{k}</dt><dd className="mt-0.5 font-medium">{v || "—"}</dd></div>
              ))}
            </dl>

            <div className="flex flex-wrap gap-2">
              {lead.phone && <><a className="btn" href={waLink(lead.phone)} target="_blank" rel="noreferrer"><MessageCircle size={14} />WhatsApp</a><a className="btn" href={`tel:${lead.phone}`}><Phone size={14} />Ligar</a></>}
              {lead.email && <a className="btn" href={`mailto:${lead.email}`}><Mail size={14} />E-mail</a>}
              {lead.instagram && <a className="btn" href={INSTAGRAM_URL(lead.instagram)} target="_blank" rel="noreferrer"><Instagram size={14} />Instagram</a>}
              {lead.maps_url && <a className="btn" href={lead.maps_url} target="_blank" rel="noreferrer"><MapPin size={14} />Maps</a>}
              {lead.website && <a className="btn" href={/^https?:/.test(lead.website) ? lead.website : `https://${lead.website}`} target="_blank" rel="noreferrer"><Globe size={14} />Site</a>}
            </div>

            {lead.notes && <div><p className="label">Observações</p><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{lead.notes}</p></div>}
            {lead.lost_reason && <p className="text-[13px] text-bad">Motivo da perda: {lead.lost_reason}</p>}

            <div className="flex flex-wrap gap-2 border-y border-edge py-4">
              {client ? <Link href={`/clients?open=${client.id}`} className="btn"><Briefcase size={14} />Ver cliente</Link> : <button className="btn" onClick={() => setConvert(true)}><Briefcase size={14} />Converter em cliente</button>}
              <Link href={`/proposals?lead=${lead.id}`} className="btn">Nova proposta</Link>
              <Link href={`/followups?lead=${lead.id}`} className="btn">Mensagem de follow-up</Link>
              {proposals.length > 0 && <span className="self-center text-[12px] text-mute">{proposals.length} proposta(s)</span>}
            </div>

            <div>
              <p className="label">Histórico de interações</p>
              <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; crm.logInteraction(lead.id, kind, text.trim()); setText(""); }}>
                <select className="field !h-9 !w-28 !text-[12.5px]" value={kind} onChange={(e) => setKind(e.target.value as InteractionKind)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
                <input className="field !h-9" value={text} onChange={(e) => setText(e.target.value)} placeholder="Registrar interação…" /><button className="btn btn-primary">Adicionar</button>
              </form>
              {history.length === 0 ? <p className="text-[13px] text-mute">Nenhuma interação registrada ainda.</p> : (
                <ol className="relative space-y-4 border-l border-edge pl-5">
                  {history.map((h) => (<li key={h.id} className="relative"><span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-edge bg-panel" />
                    <p className="text-[11.5px] text-mute">{KINDS.find((k) => k.id === h.kind)?.label ?? (h.kind === "status" ? "Status" : "Follow-up")} · {fmtDateTime(h.created_at)}</p><p className="mt-0.5 text-[13.5px] leading-relaxed">{h.content}</p></li>))}
                </ol>
              )}
            </div>
            <p className="text-[11.5px] text-mute">Status atual: {statusLabel(lead.status)}</p>
          </div>
        )}
      </Modal>
      <Modal open={!!lead && edit} onClose={() => setEdit(false)} title="Editar lead" wide>{lead && <LeadForm initial={lead} onCancel={() => setEdit(false)} onSubmit={async (d) => { await crm.updateLead(lead.id, d); setEdit(false); }} />}</Modal>
      <Confirm open={del} onClose={() => setDel(false)} title="Excluir lead" text="O lead e todo o histórico de interações serão removidos. Essa ação não pode ser desfeita." onConfirm={async () => { if (lead) { await crm.deleteLead(lead.id); onClose(); } }} />
      <ConvertDialog leadId={convert ? id : null} onClose={() => setConvert(false)} />
    </>
  );
}
