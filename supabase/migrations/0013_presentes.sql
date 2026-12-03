-- ============================================================
-- AI Edu — Presentes: catálogo de brindes com foto, arquivo ou link
-- Mesmo contrato de ferramentas, separado na dashboard.
-- ============================================================

create table if not exists public.presentes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text not null default '',
  categoria text not null default 'Presente',
  imagem_url text not null default '',
  arquivo_url text not null default '',
  arquivo_nome text not null default '',
  link_url text not null default '',
  ativo boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

create index if not exists presentes_ordem_idx on public.presentes (ativo, ordem, criado_em);

alter table public.presentes enable row level security;

drop policy if exists "presentes_leitura" on public.presentes;
create policy "presentes_leitura" on public.presentes
  for select to authenticated using (ativo);

drop policy if exists "presentes_admin_total" on public.presentes;
create policy "presentes_admin_total" on public.presentes
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- ---------- bucket de mídia dos presentes (foto + arquivo) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'presentes', 'presentes', true, 52428800,
  array[
    'image/png','image/jpeg','image/webp','image/avif',
    'application/pdf','application/zip','application/x-zip-compressed',
    'application/octet-stream','text/plain',
    'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "presentes_midia_leitura" on storage.objects;
create policy "presentes_midia_leitura" on storage.objects
  for select to authenticated using (bucket_id = 'presentes');

drop policy if exists "presentes_midia_upload" on storage.objects;
create policy "presentes_midia_upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'presentes' and public.eh_admin());

drop policy if exists "presentes_midia_editar" on storage.objects;
create policy "presentes_midia_editar" on storage.objects
  for update to authenticated using (bucket_id = 'presentes' and public.eh_admin());
