"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [t, setT] = useState<"light" | "dark">("light");
  useEffect(() => setT((document.documentElement.dataset.theme as "light" | "dark") || "light"), []);
  const flip = () => {
    const n = t === "dark" ? "light" : "dark";
    setT(n); document.documentElement.dataset.theme = n;
    try { localStorage.setItem("anchor-crm-theme", n); } catch {}
  };
  return (
    <button onClick={flip} className={`btn btn-ghost !h-9 !w-9 !px-0 ${className}`} aria-label={t === "dark" ? "Tema claro" : "Tema escuro"} title="Alternar tema">
      {t === "dark" ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
