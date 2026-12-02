"use client";
import { ArrowUpRight, CalendarClock, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Funnel, RevenueBars, TrendLines } from "@/components/ui/charts";
import { Empty, PageHeader, PriorityDot, Stat } from "@/components/ui/kit";
import { STATUSES, serviceName } from "@/config/crm";
import { brl, fmtDate, pct, relDay } from "@/lib/format";
import { computeMetrics, isOverdue, isToday, monthlySeries } from "@/lib/metrics";
import { useCRM } from "@/store/CRMProvider";
import { motion } from "framer-motion";
import { WeekPace } from "@/components/followups/WeekPace";

export default function Dashboard() {
  const crm = useCRM();
  const m = useMemo(() => computeMetrics(crm), [crm]);
  const series = useMemo(() => monthlySeries(crm, 6), [crm]);
  const empty = crm.leads.length === 0 && crm.clients.length === 0;

  const priorities = useMemo(() => {
    const open = crm.leads.filter((l) => !["fechado", "perdido"].includes(l.status));
    const due = open.filter((l) => l.next_followup && (isToday(l.next_followup) || isOverdue(l.next_followup)))
      .sort((a, b) => +new Date(a.next_followup!) - +new Date(b.next_followup!))
      .map((l) => ({ key: "l" + l.id, href: `/hoje`, title: l.name, sub: `${l.company ?? serviceName(l.service)} · ${isOverdue(l.next_followup) ? "atrasado" : "hoje"}`, tag: "Follow-up", late: isOverdue(l.next_followup), p: l.priority }));
    const pay = crm.payments.filter((p) => !p.paid_at && p.due_date && new Date(p.due_date + "T23:59:59").getTime() <= Date.now() + 86400000)
      .map((p) => { const c = crm.clients.find((x) => x.id === p.client_id); return { key: "p" + p.id, href: "/finance", title: `${c?.name ?? "Cliente"} — ${brl(p.amount)}`, sub: `Pagamento ${p.kind} · vence ${fmtDate(p.due_date)}`, tag: "Cobrança", late: new Date(p.due_date + "T23:59:59").getTime() < Date.now(), p: "alta" }; });
    return [...due, ...pay].slice(0, 8);
  }, [crm]);

  const stats = [
    { label: "Total de leads", value: m.totalLeads },
    { label: "Novos leads", value: m.newLeads, hint: "últimos 7 dias" },
    { label: "Negociações em andamento", value: m.negotiating, hint: m.pipelineValue ? brl(m.pipelineValue) + " em jogo" : undefined },
    { label: "Follow-ups pendentes", value: m.pendingFollow, hint: "hoje e atrasados", tone: m.pendingFollow ? ("warn" as const) : undefined },
    { label: "Clientes conquistados", value: m.clients },
    { label: "Taxa de conversão", value: pct(m.conversion), hint: "clientes ÷ leads" },
    { label: "Receita prevista", value: brl(m.forecast), hint: "a receber + negociações" },
    { label: "Receita realizada", value: brl(m.realizedMonth), hint: `${brl(m.realizedTotal)} no total`, tone: m.realizedMonth ? ("ok" as const) : undefined },
    { label: "Receita mensal recorrente", value: brl(m.mrr), hint: "manutenções ativas" },
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Visão geral da operação comercial."
        actions={<Link href="/leads?new=1" className="btn btn-primary"><Plus size={15} />Novo lead</Link>} />

      {empty && (
        <div className="mb-6"><Empty icon={<ArrowUpRight size={18} />} title="Sua operação começa aqui" text="Cadastre o primeiro lead, importe uma planilha CSV ou aguarde as solicitações do formulário do site. Os indicadores se atualizam sozinhos."
          action={<div className="flex gap-2"><Link href="/leads?new=1" className="btn btn-primary">Cadastrar lead</Link><Link href="/leads?import=1" className="btn">Importar CSV</Link></div>} /></div>
      )}

      <div className="mb-3"><WeekPace compact /></div>
      <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.04 } } }} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => <motion.div key={s.label} variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0 } }}><Stat {...s} /></motion.div>)}
        <div className="card col-span-2 p-4 md:col-span-3 xl:col-span-1">
          <p className="text-[12px] text-mute">Meta do mês</p>
          {m.goal ? (<>
            <p className="mt-2 text-[24px] font-semibold tabular-nums">{Math.round(m.goalPct)}%</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fg/5"><motion.div className="h-full rounded-full bg-fg" initial={{ width: 0 }} animate={{ width: `${m.goalPct}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} /></div>
            <p className="mt-1.5 text-[11.5px] text-mute">{brl(m.realizedMonth)} de {brl(m.goal)}</p>
          </>) : <Link href="/settings" className="mt-2 block text-[13px] text-mute underline-offset-4 hover:text-fg hover:underline">Definir meta mensal</Link>}
        </div>
      </motion.div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2"><h2 className="mb-4 text-[14px] font-semibold">Receita recebida por mês</h2><RevenueBars data={series} /></section>
        <section className="card p-5"><h2 className="mb-4 text-[14px] font-semibold">Funil comercial</h2>
          <Funnel rows={STATUSES.map((s) => ({ label: s.label, dot: s.dot, n: crm.leads.filter((l) => l.status === s.id).length }))} /></section>
        <section className="card p-5 lg:col-span-2"><h2 className="mb-4 text-[14px] font-semibold">Leads e clientes por mês</h2><TrendLines data={series} /></section>
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-[14px] font-semibold">Prioridades de hoje</h2><Link href="/followups" className="text-[12px] text-mute hover:text-fg">Ver tudo</Link></div>
          {priorities.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center text-mute"><CalendarClock size={20} /><p className="mt-3 text-[13px]">Nada pendente para hoje.</p></div>
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {priorities.map((p) => (
                <li key={p.key}><Link href={p.href} className="flex items-start gap-3 rounded-lg px-2 py-2 transition hover:bg-fg/5">
                  <span className="mt-1.5">{p.tag === "Cobrança" ? <Wallet size={13} className="text-mute" /> : <PriorityDot p={p.p} />}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium">{p.title}</span><span className={`block truncate text-[12px] ${p.late ? "text-bad" : "text-mute"}`}>{p.sub}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="sr-only">{relDay(null)}</p>
    </>
  );
}
