-- ============================================================
-- AI EDU — Stripe Checkout
-- ============================================================
-- Guarda o segredo de assinatura do webhook junto da configuração do
-- gateway. A chave pública e a secreta da Stripe usam as colunas já
-- existentes (chave_publica / chave_secreta) quando provedor = 'stripe'.

alter table public.gateway_config
  add column if not exists webhook_secret text not null default '';

-- Histórico de eventos já processados (idempotência do webhook).
create table if not exists public.stripe_eventos (
  id text primary key,
  tipo text,
  pedido text,
  recebido_em timestamptz not null default now()
);

alter table public.stripe_eventos enable row level security;
-- Sem policies: apenas a service_role (servidor) lê e escreve.

comment on table public.stripe_eventos is
  'Eventos do webhook da Stripe já processados; evita liberar o mesmo pedido duas vezes.';
