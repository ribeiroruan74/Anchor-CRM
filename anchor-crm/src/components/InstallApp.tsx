"use client";
import { Download, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export function InstallApp() {
  const [ev, setEv] = useState<BIP | null>(null); const [installed, setInstalled] = useState(false); const [ios, setIos] = useState(false);
  useEffect(() => {
    setInstalled(matchMedia("(display-mode: standalone)").matches);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setEv(e as BIP); };
    window.addEventListener("beforeinstallprompt", h); window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (installed) return <p className="text-[13px] text-ok">App instalado neste dispositivo.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {ev && <button className="btn btn-primary" onClick={async () => { await ev.prompt(); await ev.userChoice; setEv(null); }}><Download size={15} />Instalar no dispositivo</button>}
      {!ev && <p className="flex items-center gap-2 text-[13px] text-mute"><Smartphone size={15} />{ios ? "No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”." : "No Chrome: menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial” no celular)."}</p>}
    </div>
  );
}
