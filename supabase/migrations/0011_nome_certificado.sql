-- ============================================================
-- AI Edu — nome completo do aluno nos certificados
-- Antes de baixar, o aluno confirma o nome completo que deve
-- aparecer no PDF. O nome é gravado no perfil e aplicado aos
-- certificados já emitidos dele.
-- ============================================================

create or replace function public.definir_nome_certificado(p_nome text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v text;
  v_partes text[];
  v_parte text;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar autenticado para informar o nome.';
  end if;

  v := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  if length(v) < 5 then
    raise exception 'Informe seu nome completo.';
  end if;
  if v ~ '[0-9]' or position('@' in v) > 0 then
    raise exception 'O nome não pode conter números ou e-mail.';
  end if;

  v_partes := string_to_array(v, ' ');
  if array_length(v_partes, 1) < 2 then
    raise exception 'Informe nome e sobrenome.';
  end if;
  foreach v_parte in array v_partes loop
    if length(v_parte) < 2 then
      raise exception 'Informe nome e sobrenome.';
    end if;
  end loop;

  update public.perfis set nome = v where id = auth.uid();
  update public.certificados set nome_aluno = v where usuario_id = auth.uid();

  return v;
end $$;

grant execute on function public.definir_nome_certificado(text) to authenticated;
revoke execute on function public.definir_nome_certificado(text) from public, anon;
