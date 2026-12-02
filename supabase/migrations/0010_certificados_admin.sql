-- ============================================================
-- AI Edu — emissão de certificados pelo administrador
-- O admin pode emitir o certificado de qualquer aluno, mesmo que
-- ele ainda não tenha concluído o curso (reconhecimento manual).
-- ============================================================

create or replace function public.emitir_certificado_para(p_usuario uuid, p_curso uuid)
returns public.certificados
language plpgsql security definer set search_path = public as $$
declare
  v_curso public.cursos%rowtype;
  v_nome text;
  v_aulas int;
  v_carga int;
  v_cert public.certificados%rowtype;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores podem emitir para outro aluno.'; end if;
  select * into v_curso from public.cursos where id = p_curso;
  if not found then raise exception 'Curso não encontrado.'; end if;

  select * into v_cert from public.certificados where usuario_id = p_usuario and curso_id = p_curso and tipo = 'curso';
  if found then return v_cert; end if;

  v_aulas := public.aulas_do_curso(p_curso);
  select coalesce(round(sum(a.duracao_seg)/60.0),0)::int into v_carga
    from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = p_curso;
  select nome into v_nome from public.perfis where id = p_usuario;

  insert into public.certificados (usuario_id, curso_id, tipo, nome_aluno, curso_titulo, carga_horaria_min, aulas_total)
  values (p_usuario, p_curso, 'curso', coalesce(v_nome,'Aluno AI Edu'), v_curso.titulo, v_carga, v_aulas)
  returning * into v_cert;
  return v_cert;
end $$;

create or replace function public.emitir_certificado_geral_para(p_usuario uuid)
returns public.certificados
language plpgsql security definer set search_path = public as $$
declare
  v_nome text;
  v_aulas int;
  v_carga int;
  v_cursos int;
  v_cert public.certificados%rowtype;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores podem emitir para outro aluno.'; end if;

  select * into v_cert from public.certificados where usuario_id = p_usuario and tipo = 'geral';
  if found then return v_cert; end if;

  select count(*), coalesce(sum(t.aulas),0), coalesce(sum(t.carga),0)
    into v_cursos, v_aulas, v_carga
    from (
      select c.id,
             (select count(*) from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id) as aulas,
             (select coalesce(round(sum(a.duracao_seg)/60.0),0)::int from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id) as carga
        from public.cursos c
       where c.ativo and exists (select 1 from public.aulas a join public.modulos m on m.id = a.modulo_id where m.curso_id = c.id)
    ) t;

  select nome into v_nome from public.perfis where id = p_usuario;

  insert into public.certificados (usuario_id, curso_id, tipo, nome_aluno, curso_titulo, carga_horaria_min, aulas_total, resumo)
  values (p_usuario, null, 'geral', coalesce(v_nome,'Aluno AI Edu'), 'Formação completa em Inteligência Artificial',
          v_carga, v_aulas,
          'por concluir todas as ' || v_cursos || ' trilhas da plataforma AI Edu, cumprindo ' || v_aulas || ' aulas.')
  returning * into v_cert;
  return v_cert;
end $$;

grant execute on function public.emitir_certificado_para(uuid, uuid) to authenticated;
grant execute on function public.emitir_certificado_geral_para(uuid) to authenticated;

-- admin lê o perfil e o progresso de qualquer aluno
drop policy if exists perfis_admin on public.perfis;
create policy perfis_admin on public.perfis for select using (public.eh_admin());
