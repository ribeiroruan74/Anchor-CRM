import { CRMProvider } from "@/store/CRMProvider";
import { Shell } from "@/components/layout/Shell";

// Telas privadas dependem de sessão e do Supabase: renderizadas sob demanda, nunca no build.
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <CRMProvider><Shell>{children}</Shell></CRMProvider>;
}
