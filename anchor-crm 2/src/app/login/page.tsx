"use client";
import { useState, type FormEvent } from "react";
import { LogoMark } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setErr("E-mail ou senha incorretos."); setBusy(false); return; }
    window.location.href = "/";
  }
  return (
    <main className="relative grid min-h-[100dvh] place-items-center px-5">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <form onSubmit={submit} className="w-full max-w-sm animate-[fade_.6s_ease-out]">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="h-12 text-fg" />
          <p className="mt-5 text-[18px] font-semibold tracking-tight">Anchor CRM</p>
          <p className="mt-1 text-[13px] text-mute">Acesso privado da Anchor Studio</p>
        </div>
        <div className="card space-y-4 p-5">
          <label className="block"><span className="label">E-mail</span><input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block"><span className="label">Senha</span><input className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {err && <p role="alert" className="text-[13px] text-bad">{err}</p>}
          <button className="btn btn-primary !h-10 w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
        </div>
      </form>
      <style>{`@keyframes fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
    </main>
  );
}
