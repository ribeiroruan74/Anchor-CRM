"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, FileText, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { statusLabel, serviceName } from "@/config/crm";
import { useCRM } from "@/store/CRMProvider";

const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { leads, clients, proposals } = useCRM();
  const router = useRouter();
  const [q, setQ] = useState(""); const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => ref.current?.focus(), 30); } }, [open]);

  const results = useMemo(() => {
    const s = norm(q.trim());
    if (!s) return [] as { key: string; icon: "lead" | "client" | "proposal"; title: string; sub: string; href: string }[];
    const hit = (...f: (string | null | undefined)[]) => f.some((x) => norm(x).includes(s));
    return [
      ...leads.filter((l) => hit(l.name, l.company, l.email, l.phone, l.instagram, l.segment)).slice(0, 6).map((l) => ({ key: "l" + l.id, icon: "lead" as const, title: l.name, sub: `${l.company ?? "Lead"} · ${statusLabel(l.status)}`, href: `/leads?open=${l.id}` })),
      ...clients.filter((c) => hit(c.name, c.company, c.email)).slice(0, 4).map((c) => ({ key: "c" + c.id, icon: "client" as const, title: c.name, sub: `Cliente · ${serviceName(c.service)}`, href: `/clients?open=${c.id}` })),
      ...proposals.filter((p) => hit(p.client_name, p.client_company, String(p.number))).slice(0, 4).map((p) => ({ key: "p" + p.id, icon: "proposal" as const, title: `Proposta nº ${p.number} — ${p.client_name}`, sub: "Proposta", href: `/proposals` })),
    ];
  }, [q, leads, clients, proposals]);

  const go = (href: string) => { onClose(); router.push(href); };
  const Icon = { lead: Users, client: Briefcase, proposal: FileText };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal aria-label="Busca global">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div initial={{ y: -10, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -6, opacity: 0 }} transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }} className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-edge bg-panel shadow-2xl">
            <div className="flex items-center gap-3 border-b border-edge px-4">
              <Search size={16} className="text-mute" />
              <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Buscar leads, clientes e propostas…" className="h-12 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-mute/70"
                onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, results.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } if (e.key === "Enter" && results[i]) go(results[i].href); }} />
              <kbd className="font-mono text-[10px] text-mute">ESC</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-1.5">
              {results.map((r, n) => { const I = Icon[r.icon]; return (
                <li key={r.key}><button onMouseEnter={() => setI(n)} onClick={() => go(r.href)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${n === i ? "bg-fg/[.07]" : ""}`}>
                  <I size={15} className="text-mute" /><span className="min-w-0"><span className="block truncate text-[13.5px] font-medium">{r.title}</span><span className="block truncate text-[12px] text-mute">{r.sub}</span></span>
                </button></li>); })}
              {q.trim() && results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-mute">Nada encontrado para “{q}”.</li>}
              {!q.trim() && <li className="px-3 py-8 text-center text-[13px] text-mute">Digite um nome, empresa, e-mail ou telefone.</li>}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
