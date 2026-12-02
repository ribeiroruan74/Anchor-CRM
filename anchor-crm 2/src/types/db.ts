export type LeadStatus = "novo" | "primeiro_contato" | "aguardando" | "negociacao" | "proposta" | "fechado" | "perdido";
export type Priority = "baixa" | "media" | "alta";
export type InteractionKind = "nota" | "whatsapp" | "ligacao" | "email" | "status" | "followup";
export type ClientStage = "aguardando_pagamento" | "briefing" | "desenvolvimento" | "aprovacao" | "pagamento_final" | "publicacao" | "entregue";
export type PaymentKind = "entrada" | "final" | "mensalidade" | "extra";
export type ProposalStatus = "rascunho" | "enviada" | "aceita" | "recusada";

export type Lead = {
  id: string; user_id?: string; name: string; company: string | null; segment: string | null; phone: string | null; email: string | null;
  instagram: string | null; website: string | null; source: string | null; service: string | null; value: number; status: LeadStatus;
  priority: Priority; next_followup: string | null; notes: string | null; lost_reason: string | null;
  maps_url: string | null; cnpj: string | null; address: string | null; lat: number | null; lng: number | null; site_check: SiteCheck | null; tags: string[];
  created_at: string; updated_at: string;
};
export type SiteCheck = { status: "sem_site" | "fraco" | "ok" | "fora_do_ar"; score: number; reasons: string[]; checked_at: string; url?: string };
export type Interaction = { id: string; lead_id: string; kind: InteractionKind; content: string; created_at: string };
export type ProposalItem = { kind: "service" | "extra"; ref: string; name: string; price: number; qty: number };
export type Proposal = {
  id: string; lead_id: string | null; number: number; client_name: string; client_company: string | null; items: ProposalItem[];
  discount_type: "valor" | "percentual"; discount_value: number; maintenance_plan: string | null; maintenance_price: number; total: number;
  valid_until: string | null; notes: string | null; status: ProposalStatus; public_token: string; viewed_at: string | null; accepted_at: string | null; accepted_name: string | null; created_at: string; updated_at: string;
};
export type Client = {
  id: string; lead_id: string | null; name: string; company: string | null; phone: string | null; email: string | null; service: string | null;
  stage: ClientStage; total: number; deadline: string | null; project_url: string | null; maintenance_plan: string | null; maintenance_price: number;
  maintenance_active: boolean; notes: string | null; created_at: string; updated_at: string;
};
export type Payment = { id: string; client_id: string; kind: PaymentKind; amount: number; due_date: string | null; paid_at: string | null; note: string | null; created_at: string };
export type Settings = {
  monthly_goal: number; company_name: string | null; company_whatsapp: string | null; company_email: string | null; company_site: string | null; proposal_validity_days: number; weekly_contacts_goal: number; saved_filters: SavedFilter[];
};
export type SavedFilter = { id: string; name: string; q: string; status: string; tag: string; site: string; priority: string };
