import type { Proposal, Settings } from "@/types/db";
/** Gera e baixa o PDF no navegador (carregamento tardio do @react-pdf). */
export async function downloadProposalPDF(p: Proposal, settings: Settings) {
  const [{ pdf }, mod, React] = await Promise.all([import("@react-pdf/renderer"), import("@/components/proposals/ProposalPDF"), import("react")]);
  mod.registerFonts(window.location.origin);
  const blob = await pdf(React.createElement(mod.ProposalPDF, { p, settings }) as never).toBlob();
  const a = document.createElement("a");
  const safe = p.client_name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  a.href = URL.createObjectURL(blob); a.download = `proposta-${String(p.number).padStart(3, "0")}-${safe || "cliente"}.pdf`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
