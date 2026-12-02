"use client";
import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";

export function AcceptForm({ token, defaultName }: { token: string; defaultName: string }) {
  const [name, setName] = useState(defaultName); const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (name.trim().length < 3) return setErr("Digite seu nome completo.");
    if (!agree) return setErr("Marque a confirmação para aceitar.");
    setBusy(true);
    try {
      const r = await fetch(`/api/public/proposal/${token}/accept`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Não foi possível registrar agora.");
      setDone(true);
    } catch (e) { setErr(e instanceof Error ? e.message : "Tente novamente."); }
    setBusy(false);
  }
  if (done) return <div className="card border-ok/40 p-6 text-center" role="status"><CheckCircle2 className="mx-auto text-ok" size={24} /><p className="mt-2 text-[16px] font-semibold">Proposta aceita. Obrigado!</p><p className="mt-1 text-[13.5px] text-mute">Vamos entrar em contato em breve para combinar o início.</p></div>;
  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <div><label htmlFor="n" className="label">Seu nome completo</label><input id="n" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
      <label className="flex items-start gap-2.5 text-[13px] leading-relaxed"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--fg))]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />Li a proposta e concordo com os itens, os valores e a condição de pagamento (50% na contratação e 50% antes da publicação).</label>
      {err && <p role="alert" className="text-[13px] text-bad">{err}</p>}
      <button className="btn btn-primary !h-11 w-full text-[14px]" disabled={busy}>{busy ? "Registrando…" : "Aceitar proposta"}</button>
    </form>
  );
}
