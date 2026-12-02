"use client";
import { motion } from "framer-motion";
import { useState } from "react";
import { brl, monthLabel } from "@/lib/format";

type S = { key: string; leads: number; clients: number; revenue: number };

/** Barras de receita recebida por mês, com tooltip simples. */
export function RevenueBars({ data }: { data: S[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  return (
    <div>
      <div className="flex h-44 items-end gap-3">
        {data.map((d, i) => (
          <div key={d.key} className="relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && <div className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-edge bg-panel px-2 py-1 text-[11.5px] font-medium shadow">{brl(d.revenue)}</div>}
            <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(d.revenue ? 4 : 1.5, (d.revenue / max) * 100)}%` }} transition={{ duration: 0.7, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }} className={`w-full rounded-t-md ${d.revenue ? "bg-fg" : "bg-edge"} ${hover === i ? "opacity-80" : ""}`} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3">{data.map((d) => <span key={d.key} className="flex-1 text-center font-mono text-[10.5px] uppercase text-mute">{monthLabel(d.key)}</span>)}</div>
    </div>
  );
}

/** Linhas de leads e clientes por mês. */
export function TrendLines({ data }: { data: S[] }) {
  const W = 560, H = 196, P = 14, B = 20;
  const max = Math.max(1, ...data.flatMap((d) => [d.leads, d.clients]));
  const x = (i: number) => 24 + (i * (W - 48)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - B - P - (v / max) * (H - B - P * 2);
  const path = (k: "leads" | "clients") => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d[k]).toFixed(1)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" role="img" aria-label="Evolução de leads e clientes por mês">
        {[0, 0.5, 1].map((t) => <line key={t} x1={8} x2={W - 8} y1={y(max * t)} y2={y(max * t)} stroke="rgb(var(--edge))" strokeDasharray="3 4" />)}
        <motion.path d={path("leads")} fill="none" stroke="rgb(var(--mute))" strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1, ease: "easeOut" }} />
        <motion.path d={path("clients")} fill="none" stroke="rgb(var(--fg))" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1, delay: 0.15, ease: "easeOut" }} />
        {data.map((d, i) => <g key={d.key}><text x={x(i)} y={H - 4} textAnchor="middle" fontSize="11" className="fill-mute font-mono uppercase">{monthLabel(d.key)}</text><circle cx={x(i)} cy={y(d.leads)} r="3" fill="rgb(var(--mute))" /><circle cx={x(i)} cy={y(d.clients)} r="3.5" fill="rgb(var(--fg))" /></g>)}
      </svg>
      <div className="mt-3 flex gap-4 text-[12px] text-mute"><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-mute" />Leads</span><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-fg" />Clientes</span></div>
    </div>
  );
}

/** Funil: quantidade de leads por etapa. */
export function Funnel({ rows }: { rows: { label: string; n: number; dot: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="flex items-center gap-3 text-[12.5px]">
          <span className="w-32 shrink-0 truncate text-mute">{r.label}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-fg/5"><motion.div className={`h-full rounded-full ${r.dot}`} initial={{ width: 0 }} animate={{ width: `${(r.n / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }} /></div>
          <span className="w-6 text-right tabular-nums">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}
