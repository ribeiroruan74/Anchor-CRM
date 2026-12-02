"use client";
import { Bookmark, Download, FileUp, MessageCircle, Plus, Search, Users, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ImportCSV } from "@/components/leads/ImportCSV";
import { LeadDrawer } from "@/components/leads/LeadDrawer";
import { LeadForm } from "@/components/leads/LeadForm";
import { Empty, Modal, PageHeader, PriorityDot } from "@/components/ui/kit";
import { PRIORITIES, SERVICES, SOURCES, STATUSES, serviceName, statusLabel } from "@/config/crm";
import { downloadCSV, leadsToRows } from "@/lib/csv";
import { brl, fmtDate } from "@/lib/format";
import { isOverdue } from "@/lib/metrics";
import { staleInfo } from "@/lib/leadtools";
import { SiteBadge } from "@/components/leads/LeadForm";
import type { SavedFilter } from "@/types/db";
import { waLink } from "@/lib/whatsapp";
import { useCRM } from "@/store/CRMProvider";

const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Leads() {
  const crm = useCRM();
  const sp = useSearchParams(); const router = useRouter();
  const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [service, setService] = useState(""); const [source, setSource] = useState(""); const [priority, setPriority] = useState("");
  const [tag, setTag] = useState(""); const [site, setSite] = useState(""); const [onlyStale, setOnlyStale] = useState(false);
  const [saving, setSaving] = useState(false); const [fname, setFname] = useState("");
  const allTags = useMemo(() => [...new Set(crm.leads.flatMap((l) => l.tags ?? []))].sort(), [crm.leads]);
  const [openNew, setOpenNew] = useState(false); const [openImport, setOpenImport] = useState(false); const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (sp.get("new")) setOpenNew(true);
    if (sp.get("import")) setOpenImport(true);
    const o = sp.get("open"); if (o) setSelected(o);
  }, [sp]);
  const clearParams = () => router.replace("/leads");

  const list = useMemo(() => {
    const s = norm(q.trim());
    return crm.leads.filter((l) =>
      (!status || l.status === status) && (!service || l.service === service) && (!source || l.source === source) && (!priority || l.priority === priority) &&
      (!tag || (l.tags ?? []).includes(tag)) &&
      (!site || (site === "nao" ? !l.site_check : l.site_check?.status === site)) &&
      (!onlyStale || !!staleInfo(l, crm.interactions)) &&
      (!s || [l.name, l.company, l.email, l.phone, l.instagram, l.segment, l.address, ...(l.tags ?? [])].some((f) => norm(f).includes(s)))
    );
  }, [crm.leads, crm.interactions, q, status, service, source, priority, tag, site, onlyStale]);
  const filtered = !!(q || status || service || source || priority || tag || site || onlyStale);
  const clear = () => { setQ(""); setStatus(""); setService(""); setSource(""); setPriority(""); setTag(""); setSite(""); setOnlyStale(false); };
  const apply = (f: SavedFilter) => { setQ(f.q); setStatus(f.status); setTag(f.tag); setSite(f.site); setPriority(f.priority); setService(""); setSource(""); setOnlyStale(false); };
  const saved = crm.settings.saved_filters ?? [];
  async function saveFilter() {
    const name = fname.trim(); if (!name) return;
    await crm.saveSettings({ saved_filters: [...saved.filter((x) => x.name.toLowerCase() !== name.toLowerCase()), { id: crypto.randomUUID(), name, q, status, tag, site, priority }] });
    setSaving(false); setFname("");
  }

  return (
    <>
      <PageHeader title="Leads" subtitle={`${crm.leads.length} no total${filtered ? ` · ${list.length} no filtro` : ""}`}
        actions={<>
          <button className="btn" onClick={() => downloadCSV(`anchor-leads-${new Date().toISOString().slice(0, 10)}.csv`, leadsToRows(list))} disabled={!list.length}><Download size={15} />Exportar CSV</button>
          <button className="btn" onClick={() => setOpenImport(true)}><FileUp size={15} />Importar CSV</button>
          <button className="btn btn-primary" onClick={() => setOpenNew(true)}><Plus size={15} />Novo lead</button>
        </>} />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input className="field !h-9 !pl-9 !text-[13px]" placeholder="Filtrar por nome, empresa, telefone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrar leads" /></div>
        <select className="field !h-9 !w-auto !text-[13px]" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Todos os status</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        <select className="field !h-9 !w-auto !text-[13px]" value={service} onChange={(e) => setService(e.target.value)} aria-label="Serviço"><option value="">Todos os serviços</option>{SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select className="field !h-9 !w-auto !text-[13px]" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Origem"><option value="">Todas as origens</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="field !h-9 !w-auto !text-[13px]" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Prioridade"><option value="">Qualquer prioridade</option>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <select className="field !h-9 !w-auto !text-[13px]" value={site} onChange={(e) => setSite(e.target.value)} aria-label="Situação do site"><option value="">Qualquer site</option><option value="sem_site">Sem site</option><option value="fraco">Site fraco</option><option value="fora_do_ar">Site fora do ar</option><option value="ok">Site ok</option><option value="nao">Não analisado</option></select>
        <select className="field !h-9 !w-auto !text-[13px]" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Etiqueta"><option value="">Todas as etiquetas</option>{allTags.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        <button className={`chip !h-9 !px-3 text-[12.5px] transition hover:border-fg/40 hover:text-fg ${onlyStale ? "border-bad/50 text-bad" : ""}`} onClick={() => setOnlyStale((v) => !v)} aria-pressed={onlyStale}>Parados</button>
        {filtered && <button className="btn btn-ghost" onClick={clear}>Limpar</button>}
      </div>
      {(saved.length > 0 || filtered) && (
        <div className="-mt-1 mb-4 flex flex-wrap items-center gap-1.5">
          {saved.length > 0 && <span className="eyebrow mr-1 flex items-center gap-1"><Bookmark size={11} />Filtros salvos</span>}
          {saved.map((f) => (
            <span key={f.id} className="chip !pr-1 transition hover:border-fg/40"><button className="hover:text-fg" onClick={() => apply(f)}>{f.name}</button><button className="grid h-4 w-4 place-items-center rounded-full hover:bg-fg/10 hover:text-bad" onClick={() => crm.saveSettings({ saved_filters: saved.filter((x) => x.id !== f.id) })} aria-label={`Excluir filtro ${f.name}`}><X size={10} /></button></span>
          ))}
          {filtered && !saving && <button className="chip border-dashed hover:border-fg/40 hover:text-fg" onClick={() => setSaving(true)}>+ Salvar este filtro</button>}
          {saving && <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); saveFilter(); }}><input autoFocus className="field !h-8 !w-48 !text-[12.5px]" placeholder="Ex.: Restaurantes sem site" value={fname} onChange={(e) => setFname(e.target.value)} aria-label="Nome do filtro" /><button className="btn btn-primary !h-8">Salvar</button><button type="button" className="btn btn-ghost !h-8" onClick={() => setSaving(false)}>Cancelar</button></form>}
        </div>
      )}

      {crm.leads.length === 0 ? (
        <Empty icon={<Users size={18} />} title="Nenhum lead cadastrado" text="Cadastre manualmente, importe uma planilha CSV ou receba solicitações pelo formulário do site."
          action={<div className="flex gap-2"><button className="btn btn-primary" onClick={() => setOpenNew(true)}>Cadastrar lead</button><button className="btn" onClick={() => setOpenImport(true)}>Importar CSV</button></div>} />
      ) : list.length === 0 ? (
        <Empty icon={<Search size={18} />} title="Nenhum lead encontrado" text="Ajuste os filtros ou a busca." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-edge text-[11.5px] text-mute"><tr>{["Lead", "Serviço", "Status", "Origem", "Valor", "Follow-up", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.id} onClick={() => setSelected(l.id)} className="cursor-pointer border-b border-edge/70 transition last:border-0 hover:bg-fg/[.03]">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><PriorityDot p={l.priority} /><div><p className="font-medium">{l.name}</p><p className="text-[12px] text-mute">{l.company ?? l.segment ?? "—"}</p></div></div>{((l.tags?.length ?? 0) > 0 || l.site_check) && <div className="mt-1.5 flex flex-wrap gap-1 pl-4"><SiteBadge s={l.site_check} />{l.tags?.slice(0, 3).map((t) => <span key={t} className="chip !px-1.5 !py-0 !text-[10.5px]">{t}</span>)}</div>}</td>
                    <td className="px-4 py-3 text-mute">{serviceName(l.service)}</td>
                    <td className="px-4 py-3"><span className="chip"><i className={`h-1.5 w-1.5 rounded-full ${STATUSES.find((s) => s.id === l.status)?.dot}`} />{statusLabel(l.status)}</span></td>
                    <td className="px-4 py-3 text-mute">{l.source ?? "—"}</td>
                    <td className="px-4 py-3 tabular-nums">{l.value ? brl(l.value) : "—"}</td>
                    <td className={`px-4 py-3 ${isOverdue(l.next_followup) && !["fechado", "perdido"].includes(l.status) ? "text-bad" : "text-mute"}`}>{fmtDate(l.next_followup)}</td>
                    <td className="px-4 py-3 text-right">{l.phone && <a href={waLink(l.phone)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="btn btn-ghost !h-8 !w-8 !px-0" aria-label={`WhatsApp ${l.name}`}><MessageCircle size={15} /></a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={openNew} onClose={() => { setOpenNew(false); clearParams(); }} title="Novo lead" wide>
        <LeadForm onCancel={() => { setOpenNew(false); clearParams(); }} onSubmit={async (d) => { const l = await crm.addLead(d); setOpenNew(false); clearParams(); if (l) setSelected(l.id); }} />
      </Modal>
      <ImportCSV open={openImport} onClose={() => { setOpenImport(false); clearParams(); }} />
      <LeadDrawer id={selected} onClose={() => { setSelected(null); if (sp.get("open")) clearParams(); }} />
    </>
  );
}
export default function Page() { return <Suspense><Leads /></Suspense>; }
