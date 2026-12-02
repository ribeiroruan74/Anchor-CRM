-- Anchor CRM — schema do Supabase (execute no SQL Editor do projeto).
-- Sistema de uso pessoal: cada tabela pertence a um usuário (user_id) e só ele enxerga os dados (RLS).

create extension if not exists "pgcrypto";

-- ---------- Leads ----------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  company text,
  segment text,
  phone text,
  email text,
  instagram text,
  website text,
  source text,
  service text,                       -- id do serviço (ex.: landing-page)
  value numeric(12,2) not null default 0,
  status text not null default 'novo' check (status in ('novo','primeiro_contato','aguardando','negociacao','proposta','fechado','perdido')),
  priority text not null default 'media' check (priority in ('baixa','media','alta')),
  next_followup timestamptz,
  notes text,
  lost_reason text,
  maps_url text,
  cnpj text,
  address text,
  lat double precision,
  lng double precision,
  site_check jsonb,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_user_status on public.leads (user_id, status);
create index if not exists leads_followup on public.leads (user_id, next_followup);

-- ---------- Histórico de interações ----------
create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  kind text not null default 'nota' check (kind in ('nota','whatsapp','ligacao','email','status','followup')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists interactions_lead on public.interactions (lead_id, created_at desc);

-- ---------- Propostas ----------
create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  number integer generated always as identity,
  client_name text not null,
  client_company text,
  items jsonb not null default '[]'::jsonb,      -- [{kind:'service'|'extra', ref, name, price, qty}]
  discount_type text not null default 'valor' check (discount_type in ('valor','percentual')),
  discount_value numeric(12,2) not null default 0,
  maintenance_plan text,                          -- essential | business | premium | null
  maintenance_price numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,         -- total do projeto (sem manutenção)
  valid_until date,
  notes text,
  status text not null default 'rascunho' check (status in ('rascunho','enviada','aceita','recusada')),
  public_token uuid not null default gen_random_uuid(),
  viewed_at timestamptz,
  accepted_at timestamptz,
  accepted_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Clientes / projetos ----------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  name text not null,
  company text,
  phone text,
  email text,
  service text,
  stage text not null default 'aguardando_pagamento' check (stage in ('aguardando_pagamento','briefing','desenvolvimento','aprovacao','pagamento_final','publicacao','entregue')),
  total numeric(12,2) not null default 0,
  deadline date,
  project_url text,
  maintenance_plan text,
  maintenance_price numeric(12,2) not null default 0,
  maintenance_active boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Pagamentos ----------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  kind text not null check (kind in ('entrada','final','mensalidade','extra')),
  amount numeric(12,2) not null,
  due_date date,
  paid_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists payments_client on public.payments (client_id);

-- ---------- Configurações (uma linha por usuário) ----------
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  monthly_goal numeric(12,2) not null default 0,
  company_name text default 'Anchor Studio',
  company_whatsapp text,
  company_email text,
  company_site text,
  proposal_validity_days integer not null default 7,
  weekly_contacts_goal integer not null default 20,
  saved_filters jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- updated_at automático ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['leads','proposals','clients','settings'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s; create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at();', t);
  end loop;
end $$;

-- ---------- Segurança (RLS): cada usuário só acessa o que é dele ----------
do $$ declare t text; begin
  foreach t in array array['leads','interactions','proposals','clients','payments','settings'] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "owner_all" on public.%I;', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());', t);
  end loop;
end $$;

create index if not exists leads_tags_gin on public.leads using gin (tags);
create index if not exists leads_maps_url on public.leads (user_id, maps_url) where maps_url is not null;
create unique index if not exists proposals_public_token on public.proposals (public_token);
