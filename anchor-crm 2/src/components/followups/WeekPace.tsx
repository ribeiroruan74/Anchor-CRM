"use client";
import Link from "next/link";
import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { weeklyPace } from "@/lib/leadtools";
import { useCRM } from "@/store/CRMProvider";

/** Meta e ritmo da semana: contatos feitos (mensagem, ligação, e-mail) contra a meta semanal. */
export function WeekPace({ compact = false }: { compact?: boolean }) {
  const { interactions, settings } = useCRM();
  const goal = Number(settings.weekly_contacts_goal) || 0;
  const w = useMemo(() => weeklyPace(interactions, goal), [interactions, goal]);
  if (!goal) return <div className="card flex items-center justify-between gap-3 p-4 text-[13px] text-mute"><span>Defina uma meta semanal de contatos para acompanhar seu ritmo.</span><Link href="/settings" className="btn">Definir meta</Link></div>;
  const status = w.done >= w.goal ? { t: "Meta da semana batida", c: "text-ok" } : w.behind > 0 ? { t: `${w.behind} atrás do ritmo`, c: "text-warn" } : { t: "No ritmo", c: "text-ok" };
  return (
    <div className={cn("card", compact ? "p-4" : "p-5")}>
      <div className="flex items-baseline justify-between gap-3"><p className="eyebrow">Ritmo da semana</p><span className={cn("text-[12px] font-medium", status.c)}>{status.t}</span></div>
      <p className="mt-2 flex items-baseline gap-1.5"><span className="text-[28px] font-semibold leading-none tabular-nums">{w.done}</span><span className="text-[13px] text-mute">de {w.goal} contatos · faltam {w.left}</span></p>
      <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-fg/10" role="progressbar" aria-valuenow={w.done} aria-valuemax={w.goal} aria-label="Contatos da semana"><div className="h-full rounded-full bg-fg transition-[width] duration-700 ease-expo" style={{ width: `${w.pct}%` }} />{w.expected > 0 && w.expected < w.goal && <i className="absolute top-0 h-full w-px bg-mute/60" style={{ left: `${(w.expected / w.goal) * 100}%` }} title="Onde você deveria estar hoje" />}</div>
    </div>
  );
}
