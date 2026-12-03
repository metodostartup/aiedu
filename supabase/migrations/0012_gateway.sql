-- ============================================================
-- AI EDU — Gateway de pagamento (checkout interno x externo)
-- ============================================================

-- ---------- configuração global do gateway ----------
create table if not exists public.gateway_config (
  id int primary key default 1 check (id = 1),
  modo text not null default 'interno' check (modo in ('interno','externo')),
  url_externa text,
  provedor text not null default 'pix' check (provedor in ('pix','mercadopago','stripe','pagseguro','asaas')),
  chave_publica text,
  chave_secreta text,
  pix_nome text,
  pix_cidade text,
  link_pagamento text,           -- link de pagamento do provedor (opcional)
  atualizado_em timestamptz not null default now()
);

insert into public.gateway_config (id) values (1) on conflict (id) do nothing;

alter table public.gateway_config enable row level security;
drop policy if exists "gateway_admin_total" on public.gateway_config;
create policy "gateway_admin_total" on public.gateway_config
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ---------- pedidos ----------
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  referencia text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  nome text not null,
  email text not null,
  cpf text,
  telefone text,
  valor numeric(10,2) not null default 497,
  status text not null default 'pendente' check (status in ('pendente','pago','cancelado')),
  provedor text,
  observacao text,
  criado_em timestamptz not null default now(),
  pago_em timestamptz
);

create index if not exists pedidos_status_idx on public.pedidos (status, criado_em desc);

alter table public.pedidos enable row level security;
drop policy if exists "pedidos_admin_total" on public.pedidos;
create policy "pedidos_admin_total" on public.pedidos
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ---------- leitura pública do gateway (sem a chave secreta) ----------
create or replace function public.portal_gateway()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'modo', g.modo,
    'url_externa', g.url_externa,
    'provedor', g.provedor,
    'chave_publica', g.chave_publica,
    'pix_nome', g.pix_nome,
    'pix_cidade', g.pix_cidade,
    'link_pagamento', g.link_pagamento,
    'preco', coalesce((p.valor->>'preco')::numeric, 497),
    'parcelas', coalesce(p.valor->>'parcelas', '12x R$ 48,63'),
    'garantia_dias', coalesce((p.valor->>'garantia_dias')::int, 7),
    'nome_plano', coalesce(p.valor->>'nome', 'Vitalício'),
    'vendas_abertas', coalesce((p.valor->>'ativo')::boolean, true)
  )
  from public.gateway_config g
  left join public.configuracoes p on p.chave = 'plano'
  where g.id = 1;
$$;

grant execute on function public.portal_gateway() to anon, authenticated;

-- ---------- abertura de pedido pelo lead (checkout interno) ----------
create or replace function public.criar_pedido(
  p_nome text,
  p_email text,
  p_cpf text default null,
  p_telefone text default null
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_nome text := btrim(coalesce(p_nome, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_valor numeric(10,2) := 497;
  v_provedor text := 'pix';
  v_ped public.pedidos;
begin
  if length(v_nome) < 5 or position(' ' in v_nome) = 0 then
    raise exception 'Informe seu nome completo (nome e sobrenome).';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Informe um e-mail válido.';
  end if;

  if exists (
    select 1 from public.pedidos
    where email = v_email and status = 'pendente' and criado_em > now() - interval '2 minutes'
  ) then
    raise exception 'Já existe um pedido recente para este e-mail. Aguarde alguns minutos.';
  end if;

  select coalesce((valor->>'preco')::numeric, 497) into v_valor
  from public.configuracoes where chave = 'plano';
  v_valor := coalesce(v_valor, 497);

  select provedor into v_provedor from public.gateway_config where id = 1;

  insert into public.pedidos (nome, email, cpf, telefone, valor, provedor)
  values (v_nome, v_email, nullif(btrim(coalesce(p_cpf, '')), ''), nullif(btrim(coalesce(p_telefone, '')), ''), v_valor, coalesce(v_provedor, 'pix'))
  returning * into v_ped;

  return jsonb_build_object(
    'id', v_ped.id,
    'referencia', v_ped.referencia,
    'valor', v_ped.valor,
    'status', v_ped.status,
    'provedor', v_ped.provedor,
    'criado_em', v_ped.criado_em
  );
end;
$$;

grant execute on function public.criar_pedido(text, text, text, text) to anon, authenticated;
