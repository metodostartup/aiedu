-- ============================================================
-- AI Edu — Captura: páginas públicas /contato/<slug> que captam
-- nome, e-mail e WhatsApp do lead e entregam um arquivo ou link.
-- O lead NÃO tem login: tudo passa por funções SECURITY DEFINER
-- que expõem só o necessário (a entrega só sai depois do envio).
-- ============================================================

create table if not exists public.capturas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null,                       -- nome interno, ex.: "Skill Grátis"
  headline text not null default '',          -- manchete da página
  subheadline text not null default '',
  descricao text not null default '',         -- o que o lead recebe
  imagem_url text not null default '',        -- foto/arte do topo (opcional)
  arquivo_url text not null default '',       -- entrega: arquivo no bucket
  arquivo_nome text not null default '',
  link_url text not null default '',          -- entrega: link externo
  botao_texto text not null default 'Quero receber',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint capturas_slug_formato check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create index if not exists capturas_ativo_idx on public.capturas (ativo, criado_em desc);

create table if not exists public.captura_leads (
  id uuid primary key default gen_random_uuid(),
  captura_id uuid not null references public.capturas (id) on delete cascade,
  nome text not null,
  email text not null,
  whatsapp text not null,
  criado_em timestamptz not null default now()
);

create unique index if not exists captura_leads_email_idx on public.captura_leads (captura_id, lower(email));
create index if not exists captura_leads_data_idx on public.captura_leads (captura_id, criado_em desc);

alter table public.capturas enable row level security;
alter table public.captura_leads enable row level security;

-- ninguém lê as tabelas pelo cliente: nem anon, nem aluno. Só o admin.
drop policy if exists "capturas_admin_total" on public.capturas;
create policy "capturas_admin_total" on public.capturas
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists "captura_leads_admin_total" on public.captura_leads;
create policy "captura_leads_admin_total" on public.captura_leads
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- ---------- API pública (sem login) ----------

-- Abre a captura: devolve só o conteúdo da página, nunca a entrega.
create or replace function public.captura_abrir(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'slug', c.slug,
    'titulo', c.titulo,
    'headline', c.headline,
    'subheadline', c.subheadline,
    'descricao', c.descricao,
    'imagem_url', c.imagem_url,
    'botao_texto', c.botao_texto,
    'tem_entrega', (c.arquivo_url <> '' or c.link_url <> '')
  )
  from public.capturas c
  where c.slug = lower(btrim(coalesce(p_slug, '')))
    and c.ativo
  limit 1;
$$;

-- Envia o contato e devolve a entrega (arquivo ou link).
create or replace function public.captura_enviar(
  p_slug text,
  p_nome text,
  p_email text,
  p_whatsapp text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  c public.capturas;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_fone text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
  v_id uuid;
begin
  select * into c
    from public.capturas
   where slug = lower(btrim(coalesce(p_slug, '')))
     and ativo
   limit 1;

  if c.id is null then
    return jsonb_build_object('ok', false, 'erro', 'captura_indisponivel');
  end if;

  if char_length(v_nome) < 2 or char_length(v_nome) > 120 then
    return jsonb_build_object('ok', false, 'erro', 'nome');
  end if;

  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' or char_length(v_email) > 160 then
    return jsonb_build_object('ok', false, 'erro', 'email');
  end if;

  if char_length(v_fone) < 10 or char_length(v_fone) > 13 then
    return jsonb_build_object('ok', false, 'erro', 'whatsapp');
  end if;

  insert into public.captura_leads (captura_id, nome, email, whatsapp)
  values (c.id, v_nome, v_email, v_fone)
  on conflict (captura_id, lower(email)) do update
    set nome = excluded.nome,
        whatsapp = excluded.whatsapp,
        criado_em = now()
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'lead_id', v_id,
    'arquivo_url', c.arquivo_url,
    'arquivo_nome', c.arquivo_nome,
    'link_url', c.link_url,
    'mensagem', c.descricao
  );
end;
$$;

revoke all on function public.captura_abrir(text) from public;
revoke all on function public.captura_enviar(text, text, text, text) from public;
grant execute on function public.captura_abrir(text) to anon, authenticated;
grant execute on function public.captura_enviar(text, text, text, text) to anon, authenticated;

-- ---------- bucket de mídia das capturas (arte do topo + entrega) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capturas', 'capturas', true, 52428800,
  array[
    'image/png','image/jpeg','image/webp','image/avif',
    'application/pdf','application/zip','application/x-zip-compressed',
    'application/octet-stream','text/plain','text/csv',
    'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "capturas_midia_leitura" on storage.objects;
create policy "capturas_midia_leitura" on storage.objects
  for select using (bucket_id = 'capturas');

drop policy if exists "capturas_midia_upload" on storage.objects;
create policy "capturas_midia_upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'capturas' and public.eh_admin());

drop policy if exists "capturas_midia_editar" on storage.objects;
create policy "capturas_midia_editar" on storage.objects
  for update to authenticated using (bucket_id = 'capturas' and public.eh_admin());
