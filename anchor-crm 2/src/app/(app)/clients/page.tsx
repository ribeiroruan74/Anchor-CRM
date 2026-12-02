"use client";
import { Briefcase } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ClientDrawer } from "@/components/clients/ClientDrawer";
import { Empty, PageHeader } from "@/components/ui/kit";
import { CLIENT_STAGES, serviceName, stageLabel } from "@/config/crm";
import { brl, fmtDateFull } from "@/lib/format";
import { useCRM } from "@/store/CRMProvider";

function Clients() {
  const crm = useCRM(); const sp = useSearchParams(); const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [stage, setStage] = useState("");
  useEffect(() => { const o = sp.get("open"); if (o) setSel(o); }, [sp]);
  const list = crm.clients.filter((c) => !stage || c.stage === stage);
  return (
    <>
      <PageHeader title="Clientes e projetos" subtitle="Cada negociação fechada vira um projeto acompanhável."
        actions={<select className="field !w-auto" value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Etapa"><option value="">Todas as etapas</option>{CLIENT_STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>} />
      {crm.clients.length === 0 ? <Empty icon={<Briefcase size={18} />} title="Nenhum cliente ainda" text="Ao fechar uma negociação no pipeline, o lead é convertido em cliente automaticamente e o projeto aparece aqui." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const idx = CLIENT_STAGES.findIndex((s) => s.id === c.stage);
            const pend = crm.payments.filter((p) => p.client_id === c.id && !p.paid_at).reduce((s, p) => s + Number(p.amount), 0);
            return (
              <button key={c.id} onClick={() => setSel(c.id)} className="card p-4 text-left transition duration-300 hover:-translate-y-0.5 hover:border-fg/30">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium">{c.name}</p><p className="truncate text-[12.5px] text-mute">{c.company ?? serviceName(c.service)}</p></div>{c.maintenance_active && <span className="chip">Manutenção</span>}</div>
                <p className="mt-3 text-[12.5px]">{stageLabel(c.stage)}</p>
                <div className="mt-2 flex gap-1">{CLIENT_STAGES.map((s, i) => <i key={s.id} className={`h-1 flex-1 rounded-full ${i <= idx ? "bg-fg" : "bg-edge"}`} />)}</div>
                <div className="mt-3 flex items-center justify-between text-[12px] text-mute"><span>{brl(c.total)}{pend ? ` · ${brl(pend)} a receber` : ""}</span><span>{c.deadline ? `Prazo ${fmtDateFull(c.deadline)}` : ""}</span></div>
              </button>);
          })}
        </div>
      )}
      <ClientDrawer id={sel} onClose={() => { setSel(null); if (sp.get("open")) router.replace("/clients"); }} />
    </>
  );
}
export default function Page() { return <Suspense><Clients /></Suspense>; }
