"use client";
import { Check, MessageCircle, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SiteBadge } from "@/components/leads/LeadForm";
import { serviceName, statusLabel } from "@/config/crm";
import { cn } from "@/lib/cn";
import { addDays, fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import { FOLLOWUP_DAYS, defaultFollowup, staleInfo } from "@/lib/leadtools";
import { startVariant, suggestMessages } from "@/lib/messages";
import { waLink } from "@/lib/whatsapp";
import { useCRM } from "@/store/CRMProvider";
import type { Lead } from "@/types/db";

/** Painel de contato: sugestão de mensagem (com variações), abertura do WhatsApp só após aprovação e reagendamento padrão em 2 dias. */
export function FollowPanel({ lead, onDone, sticky = true }: { lead: Lead; onDone?: () => void; sticky?: boolean }) {
  const crm = useCRM();
  const sender = crm.settings.company_name || "Anchor Studio";
  const sugs = useMemo(() => suggestMessages(lead, sender), [lead, sender]);
  const contacts = useMemo(() => crm.interactions.filter((i) => i.lead_id === lead.id && i.kind === "whatsapp").length, [crm.interactions, lead.id]);
  const [sid, setSid] = useState(sugs[0]?.id ?? "");
  const [vi, setVi] = useState(0);
  const [text, setText] = useState("");
  const [opened, setOpened] = useState(false);
  const [next, setNext] = useState(toLocalInput(defaultFollowup()));
  const cur = sugs.find((s) => s.id === sid) ?? sugs[0];
  const stale = staleInfo(lead, crm.interactions);
  const hist = crm.interactions.filter((i) => i.lead_id === lead.id && (i.kind === "whatsapp" || i.kind === "followup"));

  useEffect(() => {
    const first = sugs[0]; setSid(first?.id ?? ""); const v = first ? startVariant(lead.id, first.variants.length, contacts) : 0;
    setVi(v); setText(first?.variants[v] ?? ""); setOpened(false); setNext(toLocalInput(defaultFollowup()));
  }, [lead.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id: string) => { const s = sugs.find((x) => x.id === id); if (!s) return; const v = startVariant(lead.id, s.variants.length, contacts); setSid(id); setVi(v); setText(s.variants[v]); };
  const another = () => { if (!cur) return; const v = (vi + 1) % cur.variants.length; setVi(v); setText(cur.variants[v]); };
  const quick = (days: number) => setNext(toLocalInput(defaultFollowup(days)));
  const link = waLink(lead.phone, text);

  async function registerSent() {
    await crm.logInteraction(lead.id, "whatsapp", text.trim());
    await crm.updateLead(lead.id, { next_followup: fromLocalInput(next) });
    if (lead.status === "novo") await crm.moveLead(lead.id, "primeiro_contato");
    setOpened(false); onDone?.();
  }

  return (
    <div className={cn("card space-y-5 p-5", sticky && "lg:sticky lg:top-6")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold">{lead.company && lead.company !== lead.name ? `${lead.company}` : lead.name}</h2>
          <p className="text-[12.5px] text-mute">{lead.company && lead.company !== lead.name ? `${lead.name} · ` : ""}{[lead.service ? serviceName(lead.service) : null, lead.phone ?? "sem telefone"].filter(Boolean).join(" · ")}</p>
          {lead.address && <p className="mt-0.5 truncate text-[12px] text-mute">{lead.address}</p>}
        </div>
        <span className="chip shrink-0">{statusLabel(lead.status)}</span>
      </div>

      {(lead.site_check || stale || (lead.tags?.length ?? 0) > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          <SiteBadge s={lead.site_check} />
          {stale && <span className="chip border-bad/40 text-bad">Parado · {stale.reason}</span>}
          {lead.tags?.map((t) => <span key={t} className="chip">{t}</span>)}
          {lead.site_check && lead.site_check.reasons.length > 0 && lead.site_check.status !== "ok" && <p className="w-full text-[12px] text-mute">Gancho: {lead.site_check.reasons.slice(0, 2).join("; ")}.</p>}
        </div>
      )}

      <div>
        <p className="label flex items-center gap-1.5"><Sparkles size={12} />Sugestões de mensagem</p>
        <div className="mb-3 flex flex-wrap gap-1.5">{sugs.map((s) => <button key={s.id} onClick={() => pick(s.id)} className={cn("chip transition hover:border-fg/40 hover:text-fg", sid === s.id && "border-fg/50 text-fg")}>{s.label}</button>)}</div>
        <textarea className="field min-h-[150px]" value={text} onChange={(e) => setText(e.target.value)} aria-label="Mensagem" />
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="text-[11.5px] text-mute">Revise e edite. Nada é enviado sozinho.</p>
          {cur && cur.variants.length > 1 && <button className="chip shrink-0 hover:border-fg/40 hover:text-fg" onClick={another}><RefreshCw size={11} />Outra versão ({vi + 1}/{cur.variants.length})</button>}
        </div>
      </div>

      {lead.phone ? (
        <a href={link} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className="btn btn-primary !h-10 w-full"><MessageCircle size={15} />Aprovar e abrir no WhatsApp</a>
      ) : <p className="rounded-lg border border-dashed border-edge p-3 text-center text-[12.5px] text-mute">Cadastre um telefone neste lead para abrir o WhatsApp.</p>}

      {opened && (
        <div className="rounded-lg border border-fg/20 bg-fg/[.03] p-3.5">
          <p className="text-[13px] font-medium">Você enviou a mensagem?</p>
          <p className="mt-0.5 text-[12px] text-mute">Registre no histórico. O próximo retorno já está em {FOLLOWUP_DAYS} dias; mude se quiser.</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">{[["Amanhã", 1], ["2 dias", 2], ["5 dias", 5], ["1 semana", 7]].map(([l, d]) => <button key={l as string} className="chip hover:border-fg/40 hover:text-fg" onClick={() => quick(d as number)}>{l}</button>)}<input type="datetime-local" className="field !h-8 !w-auto !text-[12.5px]" value={next} onChange={(e) => setNext(e.target.value)} aria-label="Próximo retorno" /></div>
          <div className="mt-3 flex gap-2"><button className="btn btn-primary" onClick={registerSent}><Check size={14} />Registrar como enviada</button><button className="btn" onClick={() => setOpened(false)}>Não enviei</button></div>
        </div>
      )}

      <div className="border-t border-edge pt-4">
        <p className="label">Agendar retorno</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {[["Hoje 17h", 0], ["Amanhã", 1], ["2 dias", 2], ["1 semana", 7]].map(([l, d]) => <button key={l as string} className="chip hover:border-fg/40 hover:text-fg" onClick={() => { const x = addDays(new Date(), d as number); x.setHours(d === 0 ? 17 : 10, 0, 0, 0); crm.updateLead(lead.id, { next_followup: x.toISOString() }); }}>{l}</button>)}
          <input type="datetime-local" className="field !h-8 !w-auto !text-[12.5px]" value={toLocalInput(lead.next_followup)} onChange={(e) => crm.updateLead(lead.id, { next_followup: fromLocalInput(e.target.value) })} aria-label="Data do próximo follow-up" />
          {lead.next_followup && <button className="chip hover:text-bad" onClick={() => crm.updateLead(lead.id, { next_followup: null })}>Remover</button>}
        </div>
      </div>

      <div className="border-t border-edge pt-4">
        <p className="label">Histórico de mensagens</p>
        {hist.length === 0 ? <p className="text-[13px] text-mute">Nenhuma mensagem registrada.</p> : (
          <ul className="space-y-3">{hist.slice(0, 5).map((h) => <li key={h.id}><p className="text-[11.5px] text-mute">{fmtDateTime(h.created_at)}</p><p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed">{h.content}</p></li>)}</ul>
        )}
      </div>
    </div>
  );
}
