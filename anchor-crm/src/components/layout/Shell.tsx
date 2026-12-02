"use client";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, FileText, Kanban, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, Search, Settings, Users, Wallet, Briefcase, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Logo, LogoMark } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { cn } from "@/lib/cn";
import { computeMetrics } from "@/lib/metrics";
import { useCRM } from "@/store/CRMProvider";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/hoje", label: "Hoje", icon: Sun, badge: true },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/followups", label: "Follow-up", icon: CalendarClock },
  { href: "/proposals", label: "Propostas", icon: FileText },
  { href: "/clients", label: "Clientes", icon: Briefcase },
  { href: "/finance", label: "Financeiro", icon: Wallet },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const crm = useCRM();
  const [collapsed, setCollapsed] = useState(false);
  const [palette, setPalette] = useState(false);
  const m = useMemo(() => computeMetrics(crm), [crm]);

  useEffect(() => { try { setCollapsed(localStorage.getItem("anchor-crm-nav") === "1"); } catch {} }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem("anchor-crm-nav", c ? "0" : "1"); } catch {} return !c; });

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  // Notificação nativa (opcional) quando há follow-ups pendentes.
  useEffect(() => {
    if (!crm.ready || !m.pendingFollow || typeof Notification === "undefined") return;
    const key = `anchor-crm-notif-${new Date().toDateString()}`;
    if (sessionStorage.getItem(key)) return;
    if (Notification.permission === "granted") {
      new Notification("Anchor CRM", { body: `${m.pendingFollow} follow-up${m.pendingFollow > 1 ? "s" : ""} para hoje.` });
      sessionStorage.setItem(key, "1");
    }
  }, [crm.ready, m.pendingFollow]);

  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));

  return (
    <div className="min-h-[100dvh]">
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-edge bg-panel/80 backdrop-blur transition-[width] duration-300 ease-expo md:flex", collapsed ? "w-[60px]" : "w-[216px]")}>
        <div className={cn("flex h-14 items-center", collapsed ? "justify-center" : "px-4")}>{collapsed ? <LogoMark className="h-6 text-fg" /> : <Logo />}</div>
        <button onClick={() => setPalette(true)} className={cn("mx-2.5 mb-2 flex h-9 items-center gap-2 rounded-lg border border-edge text-mute transition hover:border-fg/30 hover:text-fg", collapsed ? "justify-center" : "px-2.5")} aria-label="Buscar">
          <Search size={15} />{!collapsed && <><span className="text-[13px]">Buscar</span><kbd className="ml-auto font-mono text-[10px]">⌘K</kbd></>}
        </button>
        <nav className="flex-1 space-y-0.5 px-2.5" aria-label="Principal">
          {NAV.map(({ href, label, icon: Icon, badge }) => (
            <Link key={href} href={href} title={label} className={cn("relative flex h-9 items-center gap-2.5 rounded-lg text-[13.5px] transition-colors duration-200", collapsed ? "justify-center" : "px-2.5", active(href) ? "text-fg" : "text-mute hover:bg-fg/5 hover:text-fg")}>
              {active(href) && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-fg/[.07]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <Icon size={16} className="relative" />
              {!collapsed && <span className="relative">{label}</span>}
              {badge && m.pendingFollow > 0 && <span className={cn("relative grid min-w-[18px] place-items-center rounded-full bg-fg px-1 text-[10px] font-semibold text-bg", collapsed ? "absolute right-1 top-1 !min-w-[14px] text-[9px]" : "ml-auto")}>{m.pendingFollow}</span>}
            </Link>
          ))}
        </nav>
        <div className="space-y-0.5 border-t border-edge p-2.5">
          <Link href="/settings" title="Configurações" className={cn("flex h-9 items-center gap-2.5 rounded-lg text-[13.5px] transition hover:bg-fg/5", collapsed ? "justify-center" : "px-2.5", active("/settings") ? "text-fg" : "text-mute hover:text-fg")}><Settings size={16} />{!collapsed && "Configurações"}</Link>
          <div className={cn("flex items-center", collapsed ? "flex-col gap-0.5" : "justify-between")}>
            <ThemeToggle />
            <button onClick={toggle} className="btn btn-ghost !h-9 !w-9 !px-0" aria-label="Recolher menu">{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>
            <button onClick={crm.signOut} className="btn btn-ghost !h-9 !w-9 !px-0" aria-label="Sair" title={crm.email ?? "Sair"}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-edge bg-bg/85 px-4 backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center"><button className="btn btn-ghost !h-9 !w-9 !px-0" onClick={() => setPalette(true)} aria-label="Buscar"><Search size={17} /></button><ThemeToggle /><Link href="/settings" className="btn btn-ghost !h-9 !w-9 !px-0" aria-label="Configurações"><Settings size={17} /></Link></div>
      </header>

      <main className={cn("transition-[padding] duration-300 ease-expo", collapsed ? "md:pl-[60px]" : "md:pl-[216px]")}>
        <div className={cn("mx-auto px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-8", path.startsWith("/pipeline") ? "max-w-none" : "max-w-[1280px]")}>{crm.ready ? children : <div className="grid h-[60vh] place-items-center text-[13px] text-mute">Carregando…</div>}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-edge bg-panel/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Principal">
        {NAV.filter((n) => !["/finance", "/proposals", "/followups"].includes(n.href)).map(({ href, label, icon: Icon, badge }) => (
          <Link key={href} href={href} className={cn("relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]", active(href) ? "text-fg" : "text-mute")}>
            <Icon size={18} />{label}
            {badge && m.pendingFollow > 0 && <span className="absolute right-[22%] top-1 grid h-[14px] min-w-[14px] place-items-center rounded-full bg-fg px-1 text-[9px] font-semibold text-bg">{m.pendingFollow}</span>}
          </Link>
        ))}
      </nav>

      <AnimatePresence>
        {crm.error && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} role="alert" className="fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-bad px-4 py-2.5 text-[13px] text-white shadow-lg md:bottom-6">{crm.error}</motion.div>
        )}
      </AnimatePresence>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
