"use client";
import { useEffect, useState } from "react";
import { Field, PageHeader } from "@/components/ui/kit";
import { InstallApp } from "@/components/InstallApp";
import { useCRM } from "@/store/CRMProvider";

export default function SettingsPage() {
  const { settings, saveSettings, email, signOut } = useCRM();
  const [f, setF] = useState({ goal: "", name: "", wa: "", mail: "", site: "", days: "7", weekly: "20" });
  const [saved, setSaved] = useState(false);
  useEffect(() => setF({ goal: settings.monthly_goal ? String(settings.monthly_goal) : "", name: settings.company_name ?? "", wa: settings.company_whatsapp ?? "", mail: settings.company_email ?? "", site: settings.company_site ?? "", days: String(settings.proposal_validity_days), weekly: String(settings.weekly_contacts_goal ?? 20) }), [settings]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setSaved(false); setF((x) => ({ ...x, [k]: e.target.value })); };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    await saveSettings({ monthly_goal: Number(f.goal.replace(/\./g, "").replace(",", ".")) || 0, company_name: f.name.trim() || "Anchor Studio", company_whatsapp: f.wa.trim(), company_email: f.mail.trim(), company_site: f.site.trim(), proposal_validity_days: Number(f.days) || 7, weekly_contacts_goal: Math.max(0, Math.round(Number(f.weekly) || 0)) });
    setSaved(true);
  }
  return (
    <>
      <PageHeader title="Configurações" subtitle="Metas e dados que aparecem nas propostas em PDF." />
      <form onSubmit={save} className="card grid max-w-2xl gap-4 p-5 sm:grid-cols-2">
        <Field label="Meta mensal de faturamento (R$)" className="sm:col-span-2"><input className="field" inputMode="decimal" value={f.goal} onChange={set("goal")} placeholder="0" /></Field>
        <Field label="Meta semanal de contatos"><input className="field" inputMode="numeric" value={f.weekly} onChange={set("weekly")} placeholder="20" /></Field>
        <Field label="Nome no PDF"><input className="field" value={f.name} onChange={set("name")} /></Field>
        <Field label="Validade padrão das propostas (dias)"><input className="field" inputMode="numeric" value={f.days} onChange={set("days")} /></Field>
        <Field label="WhatsApp da Anchor"><input className="field" value={f.wa} onChange={set("wa")} placeholder="(00) 00000-0000" /></Field>
        <Field label="E-mail"><input className="field" type="email" value={f.mail} onChange={set("mail")} /></Field>
        <Field label="Site" className="sm:col-span-2"><input className="field" value={f.site} onChange={set("site")} placeholder="anchorstudio.com.br" /></Field>
        <div className="flex items-center gap-3 sm:col-span-2"><button className="btn btn-primary">Salvar</button>{saved && <span role="status" className="text-[13px] text-ok">Salvo.</span>}</div>
      </form>
      <div className="card mt-4 max-w-2xl p-5"><p className="text-[13.5px] font-medium">Instalar como app</p><p className="mb-3 mt-0.5 text-[12.5px] text-mute">Abre em tela cheia, com ícone na tela inicial, como um aplicativo.</p><InstallApp /></div>
      <div className="card mt-4 flex max-w-2xl items-center justify-between p-5"><div><p className="text-[13.5px] font-medium">Sessão</p><p className="text-[12.5px] text-mute">{email ?? "—"}</p></div><button className="btn" onClick={signOut}>Sair</button></div>
    </>
  );
}
