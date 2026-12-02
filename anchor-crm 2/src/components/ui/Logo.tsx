import { LOGO_RATIO, LOGO_VIEWBOX, logoPieces } from "@/config/logo-paths";
export function LogoMark({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} className={className} style={{ aspectRatio: String(LOGO_RATIO) }} fill="currentColor" aria-hidden>
      {Object.values(logoPieces).map((d, i) => <path key={i} d={d as string} />)}
    </svg>
  );
}
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-fg">
      <LogoMark className="h-6" />
      {!compact && (
        <span className="leading-none">
          <span className="block text-[14px] font-semibold tracking-[.02em]">Anchor</span>
          <span className="mt-[3px] block font-mono text-[8px] tracking-[.32em] text-mute">CRM</span>
        </span>
      )}
    </span>
  );
}
