"use client";
import { Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { RevenueBars } from "@/components/ui/charts";
import { Empty, PageHeader, Stat } from "@/components/ui/kit";
import { PAYMENT_KINDS } from "@/config/crm";
import { brl, fmtDateFull, monthKey, monthLabel } from "@/lib/format";
import { computeMetrics, monthlySeries } from "@/lib/metrics";
import { useCRM } from "@/store/CRMProvider";

export default function Finance() {
  const crm = useCRM();
  const [tab, setTab] = useState<"pend" | "pago">("pend");
  const m = useMemo(() => computeMetrics(crm), [crm]);
  const series = useMemo(() => monthlySeries(crm, 6), [crm]);
  const name = (id: string) => crm.clients.find((c) => c.id === id)?.name ?? "—";
  const pend = crm.payments.filter((p) => !p.paid_at).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const paid = crm.payments.filter((p) => p.paid_at).sort((a, b) => +new Date(b.paid_at!) - +new Date(a.paid_at!));
  const rows = tab === "pend" ? pend : paid;

  // Previsão de faturamento: próximos 3 meses = vencimentos pendentes + recorrência.
  const forecast = useMemo(() => {
    const out: { key: string; pend: number; mrr: number }[] = [];
    const base = new Date(); base.setDate(1);
    for (let i = 0; i < 3; i++) { const d = new Date(base.getFullYear(), base.getMonth() + i, 1); out.push({ key: monthKey(d), pend: 0, mrr: m.mrr }); }
    pend.forEach((p) => { if (!p.due_date) return; const k = monthKey(p.due_date); const o = out.find((x) => x.key === k); if (o) o.pend += Number(p.amount); });
    return out;
  }, [pend, m.mrr]);
  const noDate = pend.filter((p) => !p.due_date).reduce((s, p) => s + Number(p.amount), 0);

  return (
    <>
      <PageHeader title="Financeiro" subtitle="Modelo comercial: 50% na contratação e 50% antes da publicação." />
      {crm.payments.length === 0 && crm.clients.length === 0 ? <Empty icon={<Wallet size={18} />} title="Sem movimentação financeira" text="Os pagamentos nascem quando uma negociação é fechada: entrada de 50% e pagamento final de 50%." /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Recebido no mês" value={brl(m.realizedMonth)} tone={m.realizedMonth ? "ok" : undefined} hint={`${brl(m.realizedTotal)} no total`} />
            <Stat label="Pagamentos pendentes" value={brl(m.pendingPay)} hint={`${pend.length} lançamento(s)`} tone={m.pendingPay ? "warn" : undefined} />
            <Stat label="Receita recorrente (MRR)" value={brl(m.mrr)} hint="manutenções ativas" />
            <div className="card p-4"><p className="text-[12px] text-mute">Meta mensal</p>{m.goal ? <><p className="mt-2 text-[24px] font-semibold tabular-nums">{Math.round(m.goalPct)}%</p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fg/5"><div className="h-full rounded-full bg-fg transition-all duration-700" style={{ width: `${m.goalPct}%` }} /></div><p className="mt-1.5 text-[11.5px] text-mute">{brl(m.realizedMonth)} de {brl(m.goal)}</p></> : <a href="/settings" className="mt-2 block text-[13px] text-mute underline-offset-4 hover:text-fg hover:underline">Definir meta mensal</a>}</div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2"><h2 className="mb-4 text-[14px] font-semibold">Histórico de receita</h2><RevenueBars data={series} /></section>
            <section className="card p-5"><h2 className="mb-4 text-[14px] font-semibold">Previsão de faturamento</h2>
              <ul className="space-y-3 text-[13px]">{forecast.map((f) => <li key={f.key} className="flex items-baseline justify-between"><span className="capitalize text-mute">{monthLabel(f.key)}</span><span className="tabular-nums"><b>{brl(f.pend + f.mrr)}</b>{f.mrr ? <span className="ml-1.5 text-[11.5px] text-mute">({brl(f.mrr)} recorrente)</span> : null}</span></li>)}</ul>
              {noDate > 0 && <p className="mt-3 border-t border-edge pt-3 text-[12px] text-mute">{brl(noDate)} a receber sem data (pagamento final).</p>}
            </section>
          </div>

          <section className="card mt-4 overflow-hidden">
            <div className="flex gap-1 border-b border-edge p-2">{([["pend", `Pendentes (${pend.length})`], ["pago", `Recebidos (${paid.length})`]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-[13px] transition ${tab === k ? "bg-fg/[.07] text-fg" : "text-mute hover:text-fg"}`}>{l}</button>)}</div>
            {rows.length === 0 ? <p className="p-8 text-center text-[13px] text-mute">{tab === "pend" ? "Nenhum pagamento pendente." : "Nenhum pagamento recebido ainda."}</p> : (
              <ul className="divide-y divide-edge">{rows.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-[13px]">
                  <input type="checkbox" className="accent-[rgb(var(--fg))]" checked={!!p.paid_at} onChange={() => crm.togglePaid(p.id)} aria-label="Marcar como pago" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{name(p.client_id)}</span><span className="block text-[12px] text-mute">{PAYMENT_KINDS[p.kind]}</span></span>
                  <span className="text-[12px] text-mute">{p.paid_at ? `Pago em ${fmtDateFull(p.paid_at)}` : p.due_date ? `Vence ${fmtDateFull(p.due_date)}` : "Sem vencimento"}</span>
                  <span className="w-24 text-right font-medium tabular-nums">{brl(p.amount)}</span>
                </li>))}</ul>)}
          </section>
        </>
      )}
    </>
  );
}
