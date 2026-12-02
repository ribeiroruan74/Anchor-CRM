"use client";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-1 text-[13.5px] text-mute">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-edge px-6 py-14 text-center">
      <div className="mb-4 grid h-11 w-11 place-items-center rounded-full border border-edge text-mute">{icon}</div>
      <p className="text-[14.5px] font-medium">{title}</p>
      {text && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-mute">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; side?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className={cn("fixed inset-0 z-50 flex", side ? "justify-end" : "items-end justify-center sm:items-center sm:p-6")} role="dialog" aria-modal aria-label={title}>
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={side ? { x: 40, opacity: 0 } : { y: 16, opacity: 0, scale: 0.98 }}
            animate={side ? { x: 0, opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
            exit={side ? { x: 40, opacity: 0 } : { y: 12, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className={cn("relative flex max-h-[100dvh] w-full flex-col border border-edge bg-panel shadow-2xl", side ? "h-full max-w-xl rounded-l-2xl" : cn("max-h-[92dvh] rounded-t-2xl sm:rounded-2xl", wide ? "max-w-3xl" : "max-w-lg"))}
          >
            <header className="flex items-center justify-between border-b border-edge px-5 py-3.5">
              <h2 className="text-[15px] font-semibold">{title}</h2>
              <button onClick={onClose} className="btn btn-ghost !h-8 !w-8 !px-0" aria-label="Fechar"><X size={16} /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <label className={cn("block", className)}><span className="label">{label}</span>{children}</label>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: "ok" | "warn" | "bad" }) {
  return (
    <div className="card p-4 transition duration-300 hover:border-fg/25">
      <p className="text-[12px] text-mute">{label}</p>
      <p className={cn("mt-2 text-[24px] font-semibold tracking-tight tabular-nums", tone === "ok" && "text-ok", tone === "warn" && "text-warn", tone === "bad" && "text-bad")}>{value}</p>
      {hint && <p className="mt-1 text-[11.5px] text-mute">{hint}</p>}
    </div>
  );
}

export function PriorityDot({ p }: { p: string }) {
  const c = p === "alta" ? "bg-bad" : p === "media" ? "bg-warn" : "bg-mute/50";
  return <span title={`Prioridade ${p}`} className={cn("inline-block h-1.5 w-1.5 rounded-full", c)} />;
}

export function Confirm({ open, onClose, onConfirm, title, text, label = "Excluir" }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; text: string; label?: string }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-[14px] leading-relaxed text-mute">{text}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary !bg-bad !text-white" onClick={() => { onConfirm(); onClose(); }}>{label}</button>
      </div>
    </Modal>
  );
}
