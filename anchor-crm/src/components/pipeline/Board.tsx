"use client";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { PriorityDot } from "@/components/ui/kit";
import { STATUSES, serviceName } from "@/config/crm";
import { cn } from "@/lib/cn";
import { brl, fmtDate } from "@/lib/format";
import { isOverdue } from "@/lib/metrics";
import type { Lead, LeadStatus } from "@/types/db";
import { siteLabel, staleInfo } from "@/lib/leadtools";
import { useCRM } from "@/store/CRMProvider";

function CardBody({ l, dragging }: { l: Lead; dragging?: boolean }) {
  const { interactions } = useCRM();
  const stale = staleInfo(l, interactions);
  const sl = siteLabel(l.site_check);
  const late = isOverdue(l.next_followup) && !["fechado", "perdido"].includes(l.status);
  return (
    <div className={cn("rounded-lg border border-edge bg-panel p-3 text-left shadow-sm transition", dragging ? "rotate-1 shadow-xl" : "hover:border-fg/30")}>
      <div className="flex items-start justify-between gap-2"><p className="truncate text-[13.5px] font-medium">{l.name}</p><PriorityDot p={l.priority} /></div>
      <p className="mt-0.5 truncate text-[12px] text-mute">{l.company ?? "—"}</p>
      {l.service && <p className="mt-2 truncate text-[12px] text-mute">{serviceName(l.service)}</p>}
      {(sl || stale) && <div className="mt-1.5 flex flex-wrap gap-1">{sl && l.site_check?.status !== "ok" && <span className="chip !px-1.5 !py-0 !text-[10.5px] text-warn border-warn/40">{sl}</span>}{stale && <span className="chip !px-1.5 !py-0 !text-[10.5px] text-bad border-bad/40" title={stale.reason}>Parado</span>}</div>}
      <div className="mt-2.5 flex items-center justify-between text-[12px]">
        <span className="font-semibold tabular-nums">{l.value ? brl(l.value) : "—"}</span>
        <span className={cn("flex items-center gap-1", late ? "text-bad" : "text-mute")}><CalendarClock size={11} />{fmtDate(l.next_followup)}</span>
      </div>
    </div>
  );
}

function Card({ l, onOpen }: { l: Lead; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: l.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(l.id)} className={cn("cursor-grab touch-manipulation active:cursor-grabbing", isDragging && "opacity-30")} data-lead={l.id}>
      <CardBody l={l} />
    </div>
  );
}

function Column({ id, label, dot, leads, onOpen }: { id: LeadStatus; label: string; dot: string; leads: Lead[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const total = leads.reduce((s, l) => s + Number(l.value), 0);
  return (
    <section ref={setNodeRef} data-col={id} className={cn("flex min-w-[248px] flex-1 flex-col rounded-xl border bg-fg/[.025] transition-colors duration-200", isOver ? "border-fg/40 bg-fg/[.06]" : "border-edge")}>
      <header className="flex items-center gap-2 px-3 pb-2 pt-3"><i className={cn("h-2 w-2 rounded-full", dot)} /><h3 className="text-[13px] font-semibold">{label}</h3><span className="ml-auto text-[12px] tabular-nums text-mute">{leads.length}</span></header>
      {total > 0 && <p className="px-3 pb-1 text-[11.5px] text-mute">{brl(total)}</p>}
      <div className="flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 pt-1">
        {leads.map((l) => <Card key={l.id} l={l} onOpen={onOpen} />)}
        {leads.length === 0 && <p className="m-auto px-4 py-6 text-center text-[12px] text-mute/80">Arraste um lead para cá</p>}
      </div>
    </section>
  );
}

export function Board({ leads, onMove, onOpen }: { leads: Lead[]; onMove: (id: string, to: LeadStatus) => void; onOpen: (id: string) => void }) {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  const [active, setActive] = useState<Lead | null>(null);
  const start = (e: DragStartEvent) => setActive(leads.find((l) => l.id === e.active.id) ?? null);
  const end = (e: DragEndEvent) => { setActive(null); if (e.over) onMove(String(e.active.id), e.over.id as LeadStatus); };
  return (
    <DndContext sensors={sensors} onDragStart={start} onDragEnd={end} onDragCancel={() => setActive(null)}>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8" style={{ height: "calc(100dvh - 190px)", minHeight: 420 }}>
        {STATUSES.map((s) => <Column key={s.id} id={s.id} label={s.label} dot={s.dot} leads={leads.filter((l) => l.status === s.id)} onOpen={onOpen} />)}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.16,1,0.3,1)" }}>{active && <div className="w-[256px]"><CardBody l={active} dragging /></div>}</DragOverlay>
    </DndContext>
  );
}
