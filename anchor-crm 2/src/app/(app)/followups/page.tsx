"use client";
import { Bell, CalendarClock, Check, MessageCircle, Sparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { FollowPanel } from "@/components/followups/Panel";
import { Empty, PageHeader, PriorityDot } from "@/components/ui/kit";
import { serviceName, statusLabel } from "@/config/crm";
import { cn } from "@/lib/cn";
import { addDays, fmtDateTime, fromLocalInput, relDay, toLocalInput } from "@/lib/format";
import { suggestMessages } from "@/lib/messages";
import { isOverdue, isToday } from "@/lib/metrics";
import { waLink } from "@/lib/whatsapp";
import { useCRM } from "@/store/CRMProvider";
import type { Lead } from "@/types/db";

function Group({ title, tone, items, sel, onSel }: { title: string; tone?: string; items: Lead[]; sel: string | null; onSel: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <section className="mb-5">
      <h3 className={cn("mb-1.5 flex items-center gap-2 px-1 text-[12px] font-medium", tone ?? "text-mute")}>{title}<span className="tabular-nums">{items.length}</span></h3>
      <ul className="space-y-1">
        {items.map((l) => (
          <li key={l.id}><button onClick={() => onSel(l.id)} className={cn("flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition", sel === l.id ? "border-fg/40 bg-fg/[.04]" : "border-edge bg-panel hover:border-fg/25")}>
            <PriorityDot p={l.priority} />
            <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium">{l.name}</span><span className="block truncate text-[12px] text-mute">{l.company ?? serviceName(l.service)} · {statusLabel(l.status)}</span></span>
            <span className="shrink-0 text-right text-[12px] text-mute"><span className="block">{relDay(l.next_followup)}</span><span className="block text-[11px]">{l.next_followup ? new Date(l.next_followup).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""}</span></span>
          </button></li>
        ))}
      </ul>
    </section>
  );
}

function Follow() {
  const { leads } = useCRM();
  const sp = useSearchParams();
  const [sel, setSel] = useState<string | null>(null);
  const [perm, setPerm] = useState<string>("default");
  useEffect(() => { const l = sp.get("lead"); if (l) setSel(l); }, [sp]);
  useEffect(() => { if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);

  const open = leads.filter((l) => !["fechado", "perdido"].includes(l.status));
  const withDate = open.filter((l) => l.next_followup).sort((a, b) => +new Date(a.next_followup!) - +new Date(b.next_followup!));
  const late = withDate.filter((l) => isOverdue(l.next_followup));
  const today = withDate.filter((l) => isToday(l.next_followup));
  const upcoming = withDate.filter((l) => !isOverdue(l.next_followup) && !isToday(l.next_followup));
  const noDate = open.filter((l) => !l.next_followup);
  const lead = leads.find((l) => l.id === sel) ?? null;

  return (
    <>
      <PageHeader title="Follow-up" subtitle="Quem você precisa contactar e o que dizer." actions={
        typeof Notification !== "undefined" && perm === "default" ? <button className="btn" onClick={async () => setPerm(await Notification.requestPermission())}><Bell size={15} />Ativar avisos</button> : undefined} />
      {open.length === 0 ? <Empty icon={<CalendarClock size={18} />} title="Nenhum follow-up por enquanto" text="Quando houver leads em aberto com retorno agendado, eles aparecem aqui organizados por urgência." /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div>
            {late.length + today.length === 0 && <p className="mb-5 rounded-lg border border-edge bg-panel px-4 py-3 text-[13px] text-mute">Tudo em dia: nenhum follow-up atrasado ou para hoje.</p>}
            <Group title="Atrasados" tone="text-bad" items={late} sel={sel} onSel={setSel} />
            <Group title="Hoje" tone="text-fg" items={today} sel={sel} onSel={setSel} />
            <Group title="Próximos contatos" items={upcoming} sel={sel} onSel={setSel} />
            <Group title="Sem retorno agendado" items={noDate} sel={sel} onSel={setSel} />
          </div>
          <div>{lead ? <FollowPanel lead={lead} /> : <div className="hidden rounded-xl border border-dashed border-edge p-10 text-center text-[13px] text-mute lg:block">Selecione um lead para ver sugestões de mensagem e abrir o WhatsApp.</div>}</div>
        </div>
      )}
    </>
  );
}
export default function Page() { return <Suspense><Follow /></Suspense>; }
