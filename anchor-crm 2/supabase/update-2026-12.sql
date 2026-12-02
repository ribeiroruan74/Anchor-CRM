-- Anchor CRM: atualização para quem já aplicou o schema.sql antigo.
-- Cole no SQL Editor do Supabase e execute uma vez. É seguro repetir.
alter table public.leads
  add column if not exists maps_url text,
  add column if not exists cnpj text,
  add column if not exists address text,
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists site_check jsonb,
  add column if not exists tags text[] not null default '{}';
create index if not exists leads_maps_url on public.leads (user_id, maps_url) where maps_url is not null;
create index if not exists leads_tags_gin on public.leads using gin (tags);

alter table public.settings
  add column if not exists saved_filters jsonb not null default '[]'::jsonb,
  add column if not exists weekly_contacts_goal integer not null default 20;

alter table public.proposals
  add column if not exists public_token uuid not null default gen_random_uuid(),
  add column if not exists viewed_at timestamptz,
  add column if not exists accepted_at timestamptz,
  add column if not exists accepted_name text;
create unique index if not exists proposals_public_token on public.proposals (public_token);
