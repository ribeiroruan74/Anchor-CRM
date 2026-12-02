"use client";
import { ArrowRight, CheckCircle2, Sun } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FollowPanel } from "@/components/followups/Panel";
import { WeekPace } from "@/components/followups/WeekPace";
import { Empty, PageHeader, PriorityDot } from "@/components/ui/kit";
import { SiteBadge } from "@/components/leads/LeadForm";
import { serviceName } from "@/config/crm";
import { cn } from "@/lib/cn";
import { endOfDay, relDay } from "@/lib/format";
import { staleInfo } from "@/lib/leadtools";
import { useCRM } from "@/store/CRMProvider";

const rank = { alta: 0, media: 1, baixa: 2 } as const;

export default function Hoje() {
  const crm = useCRM();
  const [done, setDone] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<string | null>(null);

  const open = useMemo(() => crm.leads.filter((l) => !["fechado", "perdido"].includes(l.status)), [crm.leads]);
  const due = useMemo(() => {
    const eod = endOfDay().getTime();
    return open.filter((l) => l.next_followup && new Date(l.next_followup).getTime() <= eod)
      .sort((a, b) => (+(new Date(a.next_followup!).getTime() > Date.now() - 864e5) - +(new Date(b.next_followup!).getTime() > Date.now() - 864e5)) || rank[a.priority] - rank[b.priority] || +new Date(a.next_followup!) - +new Date(b.next_followup!));
  }, [open]);
  // A fila é "congelada" na ordem em que apareceu: quem você já chamou continua visível, riscado, até você sair da tela.
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => { setOrder((o) => { const add = due.map((l) => l.id).filter((id) => !o.includes(id)); return add.length ? [...o, ...add] : o; }); }, [due]);
  const dueIds = useMemo(() => new Set(due.map((l) => l.id)), [due]);
  const queue = useMemo(() => order.map((id) => crm.leads.find((l) => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l && !["fechado", "perdido"].includes(l.status) || false), [order, crm.leads]);
  const isDone = (id: string) => done.has(id) || !dueIds.has(id);
  const pending = queue.filter((l) => !isDone(l.id));
  const queued = new Set(queue.map((l) => l.id));
  const stale = useMemo(() => open.filter((l) => !queued.has(l.id)).map((l) => ({ l, s: staleInfo(l, crm.interactions) })).filter((x) => x.s).sort((a, b) => b.s!.days - a.s!.days), [open, queued, crm.interactions]);
  const current = crm.leads.find((l) => l.id === sel) ?? pending[0] ?? null;

  function finished(id: string) {
    const nextPending = pending.filter((l) => l.id !== id);
    setDone((d) => new Set(d).add(id)); setSel(nextPending[0]?.id ?? null);
  }

  return (
    <>
      <PageHeader title="Hoje" subtitle={pending.length ? `${pending.length} ${pending.length === 1 ? "pessoa para chamar" : "pessoas para chamar"} hoje.` : "Nada pendente por enquanto."} />
      <div className="mb-5"><WeekPace compact /></div>

      {queue.length === 0 && due.length === 0 ? (
        <Empty icon={<Sun size={18} />} title="Tudo em dia por hoje" text="Nenhum follow-up para hoje ou atrasado. Novos leads já entram com retorno em 2 dias." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <div>
            <p className="eyebrow mb-2">Fila · {queue.length - pending.length} de {queue.length} feitos</p>
            <div className="mb-3 h-1 overflow-hidden rounded-full bg-fg/10"><div className="h-full rounded-full bg-fg transition-[width] duration-500 ease-expo" style={{ width: `${((queue.length - pending.length) / queue.length) * 100}%` }} /></div>
            <ul className="space-y-1">
              {queue.map((l) => {
                const fin = isDone(l.id); const late = new Date(l.next_followup!).getTime() < Date.now() - 864e5;
                return (
                  <li key={l.id}><button onClick={() => setSel(l.id)} className={cn("flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition", current?.id === l.id ? "border-fg/40 bg-fg/[.04]" : "border-edge bg-panel hover:border-fg/25", fin && "opacity-50")}>
                    {fin ? <CheckCircle2 size={15} className="shrink-0 text-ok" /> : <PriorityDot p={l.priority} />}
                    <span className="min-w-0 flex-1"><span className={cn("block truncate text-[13.5px] font-medium", fin && "line-through")}>{l.company ?? l.name}</span><span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-mute">{l.service && <span className="truncate">{serviceName(l.service)}</span>}<SiteBadge s={l.site_check} />{!l.service && !l.site_check && <span className="truncate">{l.phone ?? "sem telefone"}</span>}</span></span>
                    <span className={cn("shrink-0 text-[12px]", late ? "text-bad" : "text-mute")}>{relDay(l.next_followup)}</span>
                  </button></li>
                );
              })}
            </ul>
          </div>
          <div>
            {current ? <FollowPanel lead={current} onDone={() => finished(current.id)} /> : (
              <div className="card grid place-items-center gap-2 p-10 text-center"><CheckCircle2 size={22} className="text-ok" /><p className="text-[15px] font-medium">Fila concluída</p><p className="max-w-xs text-[13px] text-mute">Você chamou todo mundo de hoje. Os próximos retornos já foram reagendados.</p></div>
            )}
          </div>
        </div>
      )}

      {stale.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-2 flex items-center gap-2 text-[13px] font-medium">Leads parados <span className="chip border-bad/40 text-bad">{stale.length}</span></h2>
          <p className="mb-3 text-[12.5px] text-mute">Em aberto, sem contato recente. Vale reagendar ou encerrar.</p>
          <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {stale.slice(0, 12).map(({ l, s }) => (
              <li key={l.id}><button onClick={() => { setSel(l.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex w-full items-center gap-3 rounded-lg border border-edge bg-panel px-3 py-2.5 text-left transition hover:border-fg/25">
                <PriorityDot p={l.priority} /><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{l.company ?? l.name}</span><span className="block truncate text-[12px] text-bad">{s!.reason}</span></span><ArrowRight size={14} className="text-mute" />
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
