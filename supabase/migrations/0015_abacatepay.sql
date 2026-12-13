-- ============================================================
-- AI EDU — AbacatePay como provedor do checkout interno
-- ============================================================
-- A tabela gateway_config nasceu com uma lista fixa de provedores.
-- Reabrimos a lista para aceitar 'abacatepay'.

do $$
declare
  c record;
begin
  for c in
    select conname
      from pg_constraint
     where conrelid = 'public.gateway_config'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%provedor%'
  loop
    execute format('alter table public.gateway_config drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.gateway_config
  add constraint gateway_config_provedor_check
  check (provedor in ('pix','stripe','abacatepay','mercadopago','pagseguro','asaas'));

comment on column public.gateway_config.chave_secreta is
  'Stripe: sk_… · AbacatePay: chave de API (Bearer).';
comment on column public.gateway_config.webhook_secret is
  'Stripe: whsec_… · AbacatePay: secret informado na URL do webhook.';
