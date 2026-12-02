"use client";
import { Check, Download, FileText, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ConvertDialog } from "@/components/clients/ConvertDialog";
import { ProposalBuilder } from "@/components/proposals/ProposalBuilder";
import { Confirm, Empty, PageHeader } from "@/components/ui/kit";
import { PROPOSAL_STATUS } from "@/config/crm";
import { brl, fmtDateFull } from "@/lib/format";
import { downloadProposalPDF } from "@/lib/pdf";
import { useCRM } from "@/store/CRMProvider";
import type { Proposal, ProposalStatus } from "@/types/db";

function Proposals() {
  const crm = useCRM(); const sp = useSearchParams();
  const [builder, setBuilder] = useState(false); const [edit, setEdit] = useState<Proposal | null>(null); const [leadId, setLeadId] = useState<string | null>(null);
  const [del, setDel] = useState<Proposal | null>(null); const [busy, setBusy] = useState<string | null>(null); const [copied, setCopied] = useState<string | null>(null); const [convert, setConvert] = useState<string | null>(null);
  useEffect(() => { const l = sp.get("lead"); if (l) { setLeadId(l); setEdit(null); setBuilder(true); } }, [sp]);

  async function pdf(p: Proposal) { setBusy(p.id); try { await downloadProposalPDF(p, crm.settings); } finally { setBusy(null); } }
  async function copyLink(p: Proposal) {
    if (p.status === "rascunho") await setStatus(p, "enviada");
    const url = `${window.location.origin}/p/${p.public_token}`;
    try { await navigator.clipboard.writeText(url); } catch { window.prompt("Copie o link da proposta:", url); }
    setCopied(p.id); setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 2500);
  }
  async function setStatus(p: Proposal, s: ProposalStatus) {
    await crm.updateProposal(p.id, { status: s });
    if (s === "enviada" && p.lead_id) { const l = crm.leads.find((x) => x.id === p.lead_id); if (l && ["novo", "primeiro_contato", "aguardando", "negociacao"].includes(l.status)) await crm.moveLead(l.id, "proposta"); }
    if (s === "aceita" && p.lead_id) setConvert(p.lead_id);
  }

  return (
    <>
      <PageHeader title="Propostas" subtitle="Monte a proposta, envie o link para o cliente aceitar online ou gere o PDF." actions={<button className="btn btn-primary" onClick={() => { setEdit(null); setLeadId(null); setBuilder(true); }}><Plus size={15} />Nova proposta</button>} />
      {crm.proposals.length === 0 ? <Empty icon={<FileText size={18} />} title="Nenhuma proposta criada" text="Selecione serviços, extras, desconto e manutenção; o PDF sai com a identidade da Anchor." action={<button className="btn btn-primary" onClick={() => setBuilder(true)}>Criar proposta</button>} /> : (
        <div className="space-y-2">
          {crm.proposals.map((p) => (
            <div key={p.id} className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
              <div className="min-w-[180px] flex-1"><p className="font-medium">Nº {String(p.number).padStart(3, "0")} · {p.client_name}</p><p className="text-[12.5px] text-mute">{p.items.map((i) => i.name).slice(0, 3).join(", ")}{p.items.length > 3 ? ` +${p.items.length - 3}` : ""}</p>{(p.accepted_at || p.viewed_at) && <p className={`mt-0.5 text-[12px] ${p.accepted_at ? "text-ok" : "text-mute"}`}>{p.accepted_at ? `Aceita online por ${p.accepted_name ?? "cliente"} em ${fmtDateFull(p.accepted_at)}` : `Cliente abriu o link em ${fmtDateFull(p.viewed_at)}`}</p>}</div>
              <div className="text-right"><p className="text-[15px] font-semibold tabular-nums">{brl(p.total)}</p><p className="text-[11.5px] text-mute">criada em {fmtDateFull(p.created_at)}</p></div>
              <select className="field !h-8 !w-auto !text-[12.5px]" value={p.status} onChange={(e) => setStatus(p, e.target.value as ProposalStatus)} aria-label="Status da proposta">{Object.entries(PROPOSAL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <div className="flex gap-1">
                <button className="btn" onClick={() => copyLink(p)} title="Copia o link público com botão de aceitar">{copied === p.id ? <><Check size={14} />Link copiado</> : <><Link2 size={14} />Copiar link</>}</button>
                <button className="btn" disabled={busy === p.id} onClick={() => pdf(p)}><Download size={14} />{busy === p.id ? "Gerando…" : "PDF"}</button>
                <button className="btn btn-ghost !w-9 !px-0" onClick={() => { setEdit(p); setBuilder(true); }} aria-label="Editar"><Pencil size={15} /></button>
                <button className="btn btn-ghost !w-9 !px-0 hover:!text-bad" onClick={() => setDel(p)} aria-label="Excluir"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ProposalBuilder open={builder} onClose={() => { setBuilder(false); setEdit(null); }} leadId={leadId} edit={edit} />
      <Confirm open={!!del} onClose={() => setDel(null)} title="Excluir proposta" text="A proposta será removida permanentemente." onConfirm={() => del && crm.deleteProposal(del.id)} />
      <ConvertDialog leadId={convert} onClose={() => setConvert(null)} />
    </>
  );
}
export default function Page() { return <Suspense><Proposals /></Suspense>; }
