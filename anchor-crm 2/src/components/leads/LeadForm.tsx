"use client";
import { AlertTriangle, Globe, Link2, Loader2, MapPin, Search, X } from "lucide-react";
import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { Field } from "@/components/ui/kit";
import { PRIORITIES, SERVICES, SOURCES, STATUSES, servicePrice } from "@/config/crm";
import { cn } from "@/lib/cn";
import { digits, fromLocalInput, toLocalInput } from "@/lib/format";
import { autoTags, cleanTags, defaultFollowup, findDuplicate, siteLabel } from "@/lib/leadtools";
import { useCRM } from "@/store/CRMProvider";
import type { Lead, SiteCheck } from "@/types/db";

export type LeadDraft = Partial<Lead> & { name: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const ct = r.headers.get("content-type") ?? "";
  if (!ct.includes("json")) throw new Error("Sessão expirada. Entre novamente.");
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Erro inesperado");
  return j as T;
}
const fmtCnpj = (v: string) => digits(v).slice(0, 14).replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");

export function SiteBadge({ s }: { s?: SiteCheck | null }) {
  const label = siteLabel(s); if (!label || !s) return null;
  const tone = s.status === "ok" ? "text-ok border-ok/30" : "text-warn border-warn/40";
  return <span className={cn("chip", tone)}><Globe size={11} />{label}</span>;
}

export function LeadForm({ initial, onSubmit, onCancel, submitLabel = "Salvar lead" }: { initial?: Partial<Lead>; onSubmit: (l: LeadDraft) => Promise<void> | void; onCancel: () => void; submitLabel?: string }) {
  const crm = useCRM();
  const isNew = !initial?.id;
  const [f, setF] = useState({
    name: initial?.name ?? "", company: initial?.company ?? "", segment: initial?.segment ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "",
    instagram: initial?.instagram ?? "", website: initial?.website ?? "", source: initial?.source ?? "", service: initial?.service ?? "", value: initial?.value ? String(initial.value) : "",
    status: initial?.status ?? "novo", priority: initial?.priority ?? "media", next: toLocalInput(initial ? initial.next_followup : defaultFollowup()), notes: initial?.notes ?? "",
    maps_url: initial?.maps_url ?? "", cnpj: initial?.cnpj ?? "", address: initial?.address ?? "",
  });
  const [geo, setGeo] = useState<{ lat: number | null; lng: number | null }>({ lat: initial?.lat ?? null, lng: initial?.lng ?? null });
  const [site, setSite] = useState<SiteCheck | null>(initial?.site_check ?? null);
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []); const [tagIn, setTagIn] = useState("");
  const [mapsIn, setMapsIn] = useState(""); const [mapsBusy, setMapsBusy] = useState(false); const [mapsMsg, setMapsMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [cnpjBusy, setCnpjBusy] = useState(false); const [cnpjMsg, setCnpjMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [siteBusy, setSiteBusy] = useState(false);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const allTags = useMemo(() => [...new Set(crm.leads.flatMap((l) => l.tags ?? []))].sort(), [crm.leads]);
  const dup = useMemo(() => findDuplicate(crm.leads, { id: initial?.id, phone: f.phone, maps_url: f.maps_url, cnpj: f.cnpj }), [crm.leads, initial?.id, f.phone, f.maps_url, f.cnpj]);

  async function runSite(url: string) {
    setSiteBusy(true);
    try { setSite(url.trim() ? await api<SiteCheck>("/api/site-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) }) : { status: "sem_site", score: 0, reasons: ["não tem site próprio"], checked_at: new Date().toISOString() }); }
    catch { setSite(null); }
    setSiteBusy(false);
  }

  async function fromMaps() {
    if (!mapsIn.trim()) return;
    setMapsBusy(true); setMapsMsg(null);
    try {
      const d = await api<{ name: string; lat: number | null; lng: number | null; maps_url: string; address: string | null; phone: string | null; website: string | null; instagram: string | null }>("/api/maps", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: mapsIn.trim() }) });
      setF((x) => ({ ...x, name: x.name || d.name, company: x.company || d.name, address: d.address || x.address, maps_url: d.maps_url, phone: x.phone || d.phone || "", website: x.website || d.website || "", instagram: x.instagram || d.instagram || "", source: x.source || "Google Maps" }));
      setGeo({ lat: d.lat, lng: d.lng });
      const got = ["nome", d.address && "endereço", d.phone && "telefone", d.website && "site"].filter(Boolean) as string[];
      const miss = [!d.phone && "telefone", !d.website && "site"].filter(Boolean) as string[];
      setMapsMsg({ ok: true, t: `Preenchi: ${got.join(", ")}.${d.address ? " O endereço é aproximado (pelas coordenadas): confira." : ""}${miss.length ? ` Não achei ${miss.join(" nem ")}; complete se tiver.` : ""}` });
      if (d.website) runSite(d.website); else setSite({ status: "sem_site", score: 0, reasons: ["não tem site próprio"], checked_at: new Date().toISOString() });
    } catch (e) { setMapsMsg({ ok: false, t: e instanceof Error ? e.message : "Não consegui ler esse link." }); }
    setMapsBusy(false);
  }

  async function fromCnpj() {
    setCnpjBusy(true); setCnpjMsg(null);
    try {
      const d = await api<{ company: string; legal_name: string; segment: string; phone: string | null; email: string | null; address: string; situation: string | null }>(`/api/cnpj?cnpj=${digits(f.cnpj)}`);
      setF((x) => ({ ...x, company: x.company || d.company || d.legal_name, name: x.name || d.company || d.legal_name, segment: x.segment || d.segment, phone: x.phone || d.phone || "", email: x.email || d.email || "", address: x.address || d.address }));
      setCnpjMsg({ ok: true, t: `${d.legal_name || d.company}${d.situation ? ` · situação ${d.situation.toLowerCase()}` : ""}` });
    } catch (e) { setCnpjMsg({ ok: false, t: e instanceof Error ? e.message : "Não consegui consultar." }); }
    setCnpjBusy(false);
  }

  const addTag = (raw: string) => { const t = cleanTags([...tags, ...raw.split(",")]); setTags(t); setTagIn(""); };
  const tagKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagIn); } else if (e.key === "Backspace" && !tagIn && tags.length) setTags(tags.slice(0, -1)); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr("Informe o nome do contato.");
    setBusy(true); setErr("");
    let sc = site;
    const urlNow = f.website.trim();
    if ((!sc && (urlNow || f.maps_url)) || (sc && urlNow && sc.url && sc.url !== (/^https?:\/\//i.test(urlNow) ? urlNow : `https://${urlNow}`) && !sc.url.startsWith((/^https?:\/\//i.test(urlNow) ? urlNow : `https://${urlNow}`).replace(/\/$/, "")))) {
      try { sc = urlNow ? await api<SiteCheck>("/api/site-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: urlNow }) }) : { status: "sem_site", score: 0, reasons: ["não tem site próprio"], checked_at: new Date().toISOString() }; } catch { /* salva sem análise */ }
    }
    const val = Number(String(f.value).replace(/\./g, "").replace(",", "."));
    await onSubmit({
      name: f.name.trim(), company: f.company.trim() || null, segment: f.segment.trim() || null, phone: f.phone.trim() || null, email: f.email.trim() || null,
      instagram: f.instagram.trim() || null, website: urlNow || null, source: f.source || null, service: f.service || null,
      value: isFinite(val) ? val : 0, status: f.status as Lead["status"], priority: f.priority as Lead["priority"], next_followup: fromLocalInput(f.next), notes: f.notes.trim() || null,
      maps_url: f.maps_url || null, cnpj: digits(f.cnpj) || null, address: f.address.trim() || null, lat: geo.lat, lng: geo.lng, site_check: sc,
      tags: cleanTags([...tags, ...(isNew ? autoTags({ site_check: sc, maps_url: f.maps_url }) : [])]),
    });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {isNew && (
        <div className="rounded-xl border border-edge bg-fg/[.025] p-3.5 sm:col-span-2">
          <label className="label flex items-center gap-1.5" htmlFor="maps-in"><MapPin size={12} />Importar do Google Maps</label>
          <div className="flex gap-2">
            <div className="relative flex-1"><Link2 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input id="maps-in" className="field !pl-9" placeholder="Cole o link do negócio no Google Maps" value={mapsIn} onChange={(e) => setMapsIn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); fromMaps(); } }} /></div>
            <button type="button" className="btn btn-primary !h-10" onClick={fromMaps} disabled={mapsBusy || !mapsIn.trim()}>{mapsBusy ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}Buscar</button>
          </div>
          {mapsMsg && <p role="status" className={cn("mt-2 text-[12.5px]", mapsMsg.ok ? "text-mute" : "text-bad")}>{mapsMsg.t}</p>}
          {!mapsMsg && <p className="mt-2 text-[12px] text-mute">No Maps: abra o negócio → Compartilhar → Copiar link. Preenche nome, endereço e, quando existir, telefone e site.</p>}
        </div>
      )}
      {dup && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-[13px] sm:col-span-2"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-warn" /><span>Já existe um lead com o mesmo {dup.by}: <b>{dup.lead.company || dup.lead.name}</b>. Confira antes de salvar para não duplicar.</span></div>
      )}
      <Field label="Nome *" className="sm:col-span-2"><input className="field" autoFocus={!isNew} value={f.name} onChange={set("name")} aria-invalid={!!err} /></Field>
      <Field label="Empresa"><input className="field" value={f.company} onChange={set("company")} /></Field>
      <Field label="Segmento"><input className="field" value={f.segment} onChange={set("segment")} placeholder="Ex.: Odontologia" /></Field>
      <Field label="Telefone / WhatsApp"><input className="field" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="(11) 90000-0000" /></Field>
      <Field label="E-mail"><input className="field" type="email" value={f.email} onChange={set("email")} /></Field>
      <Field label="CNPJ (opcional)">
        <div className="flex gap-2"><input className="field" inputMode="numeric" value={f.cnpj} onChange={(e) => setF((x) => ({ ...x, cnpj: fmtCnpj(e.target.value) }))} placeholder="00.000.000/0000-00" /><button type="button" className="btn !h-10 shrink-0" onClick={fromCnpj} disabled={cnpjBusy || digits(f.cnpj).length !== 14}>{cnpjBusy ? <Loader2 size={14} className="animate-spin" /> : "Buscar"}</button></div>
        {cnpjMsg && <p className={cn("mt-1.5 text-[12px]", cnpjMsg.ok ? "text-mute" : "text-bad")}>{cnpjMsg.t}</p>}
      </Field>
      <Field label="Instagram"><input className="field" value={f.instagram} onChange={set("instagram")} placeholder="@perfil" /></Field>
      <Field label="Site atual" className="sm:col-span-2">
        <div className="flex gap-2"><input className="field" value={f.website} onChange={(e) => { setF((x) => ({ ...x, website: e.target.value })); setSite(null); }} placeholder="https:// (deixe vazio se não tiver)" /><button type="button" className="btn !h-10 shrink-0" onClick={() => runSite(f.website)} disabled={siteBusy}>{siteBusy ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}Analisar site</button></div>
        {site && <div className="mt-2 flex flex-wrap items-center gap-2"><SiteBadge s={site} />{site.reasons.length > 0 && <span className="text-[12px] text-mute">{site.reasons.slice(0, 3).join(" · ")}</span>}</div>}
      </Field>
      <Field label="Endereço" className="sm:col-span-2"><input className="field" value={f.address} onChange={set("address")} placeholder="Rua, bairro, cidade" /></Field>
      <Field label="Origem do lead"><select className="field" value={f.source} onChange={set("source")}><option value="">—</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label="Serviço de interesse"><select className="field" value={f.service} onChange={(e) => { const id = e.target.value; setF((x) => ({ ...x, service: id, value: x.value || (id ? String(servicePrice(id)) : "") })); }}><option value="">—</option>{SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field label="Valor estimado (R$)"><input className="field" inputMode="decimal" value={f.value} onChange={set("value")} placeholder="0" /></Field>
      <Field label="Prioridade"><select className="field" value={f.priority} onChange={set("priority")}>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
      <Field label="Status"><select className="field" value={f.status} onChange={set("status")}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
      <Field label="Próximo follow-up"><input className="field" type="datetime-local" value={f.next} onChange={set("next")} />{isNew && <p className="mt-1 text-[11.5px] text-mute">Padrão: daqui a 2 dias, às 10h.</p>}</Field>
      <Field label="Etiquetas" className="sm:col-span-2">
        <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-edge bg-panel px-2 py-1.5 focus-within:border-fg/40 focus-within:ring-4 focus-within:ring-fg/5">
          {tags.map((t) => <span key={t} className="chip !text-fg">{t}<button type="button" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remover ${t}`} className="text-mute hover:text-bad"><X size={11} /></button></span>)}
          <input list="tag-list" className="min-w-[120px] flex-1 bg-transparent px-1 text-[14px] outline-none placeholder:text-mute/70" value={tagIn} onChange={(e) => setTagIn(e.target.value)} onKeyDown={tagKey} onBlur={() => tagIn.trim() && addTag(tagIn)} placeholder={tags.length ? "" : "Ex.: restaurante, recife — Enter para adicionar"} aria-label="Adicionar etiqueta" />
          <datalist id="tag-list">{allTags.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        {isNew && <p className="mt-1 text-[11.5px] text-mute">“sem-site”, “site-fraco” e “google-maps” entram sozinhas quando se aplicam.</p>}
      </Field>
      <Field label="Observações" className="sm:col-span-2"><textarea className="field min-h-[84px]" value={f.notes} onChange={set("notes")} /></Field>
      {err && <p role="alert" className="text-[13px] text-bad sm:col-span-2">{err}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn" onClick={onCancel}>Cancelar</button><button className="btn btn-primary" disabled={busy}>{busy ? "Salvando…" : submitLabel}</button></div>
    </form>
  );
}
