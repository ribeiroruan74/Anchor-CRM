import type { ClientStage, InteractionKind, LeadStatus, PaymentKind, Priority, ProposalStatus } from "@/types/db";

export const SERVICES = [
  { id: "link-na-bio", name: "Link na bio", price: 149 },
  { id: "cardapio-digital", name: "Cardápio digital", price: 249 },
  { id: "landing-page", name: "Landing page", price: 400 },
  { id: "portfolio-profissional", name: "Portfólio", price: 499 },
  { id: "site-institucional", name: "Site institucional", price: 799 },
  { id: "catalogo-digital", name: "Catálogo digital", price: 899 },
  { id: "site-imobiliario", name: "Site imobiliário", price: 1199 },
  { id: "loja-virtual", name: "Loja virtual", price: 1499 },
  { id: "sistema-personalizado", name: "Sistema personalizado", price: 1999 },
] as const;
export const serviceName = (id?: string | null) => SERVICES.find((s) => s.id === id)?.name ?? (id || "—");
export const servicePrice = (id?: string | null) => SERVICES.find((s) => s.id === id)?.price ?? 0;

export const EXTRAS = [
  { id: "pagina-adicional", name: "Página adicional", price: 100 },
  { id: "idioma-adicional", name: "Idioma adicional", price: 150 },
  { id: "google-analytics", name: "Google Analytics", price: 80 },
  { id: "seo-avancado", name: "SEO avançado", price: 200 },
  { id: "agendamento", name: "Integração com agendamento", price: 150 },
  { id: "redacao", name: "Redação profissional", price: 150 },
  { id: "identidade-visual", name: "Identidade visual básica", price: 299 },
] as const;

export const MAINTENANCE = [
  { id: "essential", name: "Essential", price: 49, perks: ["Hospedagem", "Certificado SSL", "Suporte técnico", "1 alteração simples por mês"] },
  { id: "business", name: "Business", price: 99, perks: ["Tudo do Essential", "4 alterações simples por mês", "Relatório mensal de acessos"] },
  { id: "premium", name: "Premium", price: 199, perks: ["Tudo do Business", "8 alterações simples por mês", "Acompanhamento de SEO", "Atendimento prioritário"] },
] as const;
export const maintenancePrice = (id?: string | null) => MAINTENANCE.find((m) => m.id === id)?.price ?? 0;

export const STATUSES: { id: LeadStatus; label: string; dot: string }[] = [
  { id: "novo", label: "Novo lead", dot: "bg-mute" },
  { id: "primeiro_contato", label: "Primeiro contato", dot: "bg-sky-500" },
  { id: "aguardando", label: "Aguardando resposta", dot: "bg-amber-500" },
  { id: "negociacao", label: "Em negociação", dot: "bg-violet-500" },
  { id: "proposta", label: "Proposta enviada", dot: "bg-indigo-500" },
  { id: "fechado", label: "Fechado", dot: "bg-emerald-500" },
  { id: "perdido", label: "Perdido", dot: "bg-rose-500" },
];
export const statusLabel = (id: string) => STATUSES.find((s) => s.id === id)?.label ?? id;
export const OPEN_STATUSES: LeadStatus[] = ["novo", "primeiro_contato", "aguardando", "negociacao", "proposta"];

export const PRIORITIES: { id: Priority; label: string }[] = [{ id: "alta", label: "Alta" }, { id: "media", label: "Média" }, { id: "baixa", label: "Baixa" }];
export const SOURCES = ["Site (formulário)", "Google Maps", "Instagram", "WhatsApp", "Indicação", "Google", "Anúncio", "Outro"];
export const KINDS: { id: InteractionKind; label: string }[] = [
  { id: "nota", label: "Nota" }, { id: "whatsapp", label: "WhatsApp" }, { id: "ligacao", label: "Ligação" }, { id: "email", label: "E-mail" },
];
export const CLIENT_STAGES: { id: ClientStage; label: string }[] = [
  { id: "aguardando_pagamento", label: "Aguardando pagamento inicial" },
  { id: "briefing", label: "Briefing" },
  { id: "desenvolvimento", label: "Desenvolvimento" },
  { id: "aprovacao", label: "Aprovação" },
  { id: "pagamento_final", label: "Pagamento final" },
  { id: "publicacao", label: "Publicação" },
  { id: "entregue", label: "Entregue" },
];
export const stageLabel = (id: string) => CLIENT_STAGES.find((s) => s.id === id)?.label ?? id;
export const PAYMENT_KINDS: Record<PaymentKind, string> = { entrada: "Entrada (50%)", final: "Pagamento final (50%)", mensalidade: "Mensalidade", extra: "Extra" };
export const PROPOSAL_STATUS: Record<ProposalStatus, string> = { rascunho: "Rascunho", enviada: "Enviada", aceita: "Aceita", recusada: "Recusada" };
export const INSTAGRAM_URL = (h?: string | null) => (h ? `https://instagram.com/${h.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "")}` : "");
