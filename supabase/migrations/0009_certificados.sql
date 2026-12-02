-- ============================================================
-- AI Edu — Certificados: por curso e geral (AI Edu)
-- Emissão automática ao concluir todas as aulas de um curso.
-- ============================================================

-- ---------- estrutura ----------
alter table public.certificados alter column curso_id drop not null;

alter table public.certificados add column if not exists tipo text not null default 'curso';
alter table public.certificados add column if not exists nome_aluno text;
alter table public.certificados add column if not exists curso_titulo text;
alter table public.certificados add column if not exists carga_horaria_min int not null default 0;
alter table public.certificados add column if not exists aulas_total int not null default 0;
alter table public.certificados add column if not exists resumo text;

alter table public.certificados drop constraint if exists certificados_tipo_check;
alter table public.certificados add constraint certificados_tipo_check check (tipo in ('curso','geral'));
alter table public.certificados alter column codigo set default
  'AIEDU-' || upper(substring(replace(gen_random_uuid()::text,'-',''),1,4)) || '-' || upper(substring(replace(gen_random_uuid()::text,'-',''),1,4));

create unique index if not exists certificados_por_curso on public.certificados (usuario_id, curso_id) where tipo = 'curso';
create unique index if not exists certificados_geral     on public.certificados (usuario_id) where tipo = 'geral';
create index if not exists certificados_usuario on public.certificados (usuario_id, emitido_em desc);

-- preenche dados de quem já tinha certificado
update public.certificados c
   set nome_aluno    = coalesce(c.nome_aluno, (select p.nome from public.perfis p where p.id = c.usuario_id)),
       curso_titulo  = coalesce(c.curso_titulo, (select k.titulo from public.cursos k where k.id = c.curso_id)),
       carga_horaria_min = coalesce(nullif(c.carga_horaria_min, 0), (select coalesce(round(sum(a.duracao_seg)/60.0),0)::int from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.curso_id)),
       aulas_total   = coalesce(nullif(c.aulas_total, 0), (select count(*) from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.curso_id))
 where c.tipo = 'curso';

-- ---------- regras ----------
create or replace function public.aulas_do_curso(p_curso uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = p_curso;
$$;

create or replace function public.aulas_concluidas_no_curso(p_usuario uuid, p_curso uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int
    from public.aulas_concluidas ac
    join public.aulas a on a.id = ac.aula_id
    join public.modulos m on m.id = a.modulo_id
   where ac.usuario_id = p_usuario and m.curso_id = p_curso;
$$;

create or replace function public.curso_completo(p_usuario uuid, p_curso uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.aulas_do_curso(p_curso) > 0
     and public.aulas_concluidas_no_curso(p_usuario, p_curso) >= public.aulas_do_curso(p_curso);
$$;

create or replace function public.geral_completo(p_usuario uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) > 0
     and bool_and(public.curso_completo(p_usuario, c.id))
    from public.cursos c
   where c.ativo and exists (
     select 1 from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id
   );
$$;

-- ---------- emissão ----------
create or replace function public.emitir_certificado(p_curso uuid)
returns public.certificados
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_curso public.cursos%rowtype;
  v_nome text;
  v_aulas int;
  v_carga int;
  v_cert public.certificados%rowtype;
begin
  if uid is null then raise exception 'É preciso estar autenticado.'; end if;
  select * into v_curso from public.cursos where id = p_curso and ativo;
  if not found then raise exception 'Curso não encontrado.'; end if;

  select * into v_cert from public.certificados where usuario_id = uid and curso_id = p_curso and tipo = 'curso';
  if found then return v_cert; end if;

  if not public.curso_completo(uid, p_curso) then
    raise exception 'Conclua todas as aulas do curso para liberar o certificado.';
  end if;

  v_aulas := public.aulas_do_curso(p_curso);
  select coalesce(round(sum(a.duracao_seg)/60.0),0)::int into v_carga
    from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = p_curso;
  select nome into v_nome from public.perfis where id = uid;

  insert into public.certificados (usuario_id, curso_id, tipo, nome_aluno, curso_titulo, carga_horaria_min, aulas_total)
  values (uid, p_curso, 'curso', coalesce(v_nome,'Aluno AI Edu'), v_curso.titulo, v_carga, v_aulas)
  returning * into v_cert;
  return v_cert;
end $$;

create or replace function public.emitir_certificado_geral()
returns public.certificados
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_nome text;
  v_aulas int;
  v_carga int;
  v_cursos int;
  v_cert public.certificados%rowtype;
begin
  if uid is null then raise exception 'É preciso estar autenticado.'; end if;

  select * into v_cert from public.certificados where usuario_id = uid and tipo = 'geral';
  if found then return v_cert; end if;

  if not public.geral_completo(uid) then
    raise exception 'Conclua todas as trilhas da plataforma para liberar o certificado geral.';
  end if;

  select count(*), coalesce(sum(t.aulas),0), coalesce(sum(t.carga),0)
    into v_cursos, v_aulas, v_carga
    from (
      select c.id,
             (select count(*) from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id) as aulas,
             (select coalesce(round(sum(a.duracao_seg)/60.0),0)::int from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id) as carga
        from public.cursos c
       where c.ativo and exists (select 1 from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id)
    ) t;

  select nome into v_nome from public.perfis where id = uid;

  insert into public.certificados (usuario_id, curso_id, tipo, nome_aluno, curso_titulo, carga_horaria_min, aulas_total, resumo)
  values (uid, null, 'geral', coalesce(v_nome,'Aluno AI Edu'), 'Formação completa em Inteligência Artificial',
          v_carga, v_aulas,
          'por concluir todas as ' || v_cursos || ' trilhas da plataforma AI Edu, cumprindo ' || v_aulas || ' aulas.')
  returning * into v_cert;
  return v_cert;
end $$;

-- emite automaticamente ao concluir a última aula de um curso
create or replace function public.emite_certificados_ao_concluir()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_curso uuid;
begin
  select m.curso_id into v_curso from public.aulas a join public.modulos m on m.id = a.modulo_id where a.id = new.aula_id;
  if v_curso is null then return new; end if;
  begin
    if public.curso_completo(new.usuario_id, v_curso) then
      perform public.emitir_certificado(v_curso);
    end if;
    if public.geral_completo(new.usuario_id) then
      perform public.emitir_certificado_geral();
    end if;
  exception when others then
    raise warning 'certificado automático: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists ao_concluir_aula on public.aulas_concluidas;
create trigger ao_concluir_aula
  after insert on public.aulas_concluidas
  for each row execute function public.emite_certificados_ao_concluir();

-- o trigger roda como dono da função; emitir_certificado() usa auth.uid(), que
-- no contexto do trigger continua sendo o aluno que concluiu a aula.

-- ---------- acesso ----------
drop policy if exists certificados_dono on public.certificados;
create policy certificados_dono on public.certificados for select using (auth.uid() = usuario_id);

drop policy if exists certificados_admin on public.certificados;
create policy certificados_admin on public.certificados for all using (public.eh_admin()) with check (public.eh_admin());

-- admin acompanha o progresso de qualquer aluno
drop policy if exists aulas_admin on public.aulas_concluidas;
create policy aulas_admin on public.aulas_concluidas for select using (public.eh_admin());

drop policy if exists inscricoes_admin on public.inscricoes;
create policy inscricoes_admin on public.inscricoes for select using (public.eh_admin());

-- o aluno não insere certificado direto na tabela: só pelas funções acima
revoke insert, update, delete on public.certificados from anon, authenticated;
grant execute on function public.emitir_certificado(uuid) to authenticated;
grant execute on function public.emitir_certificado_geral() to authenticated;
grant execute on function public.curso_completo(uuid, uuid) to authenticated;
grant execute on function public.geral_completo(uuid) to authenticated;
grant execute on function public.aulas_do_curso(uuid) to authenticated;
grant execute on function public.aulas_concluidas_no_curso(uuid, uuid) to authenticated;
