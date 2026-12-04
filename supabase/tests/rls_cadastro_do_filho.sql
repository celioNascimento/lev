-- Teste do cadastro do filho. Rode em HOMOLOGAÇÃO, depois da migration 20261204280000.
-- Termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   papel=filho pode_gerir=f pessoal_criada(0)=0 perfil=Léo registro=1 cadastrar_de_novo=negado casa_inexistente=negado

do $$
declare
  v_casa uuid; v_g uuid := gen_random_uuid(); v_f uuid := gen_random_uuid();
  papel text; gerir boolean; pessoal int; perfil text; reg int; de_novo text; fantasma text;
begin
  insert into auth.users (id, aud, role, email) values (v_g, 'authenticated', 'authenticated', 'teste-filho-g@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_f, 'authenticated', 'authenticated', 'leo.test@familia.lev.invalid');
  insert into public.casas (nome, tipo) values ('Família teste filho', 'familia') returning id into v_casa;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_g, 'adulto', true);
  perform public.filho_cadastrar(v_casa, v_g, v_f, 'Léo');
  select m.papel, m.pode_gerir into papel, gerir from public.casa_membros m where m.casa_id = v_casa and m.user_id = v_f;
  select count(*) into pessoal from public.casas where tipo = 'pessoal' and dono_id = v_f;
  select nome into perfil from public.perfis_pessoa where user_id = v_f;
  select count(*) into reg from public.casa_registro where casa_id = v_casa and acao = 'cadastrou_filho';
  begin
    perform public.filho_cadastrar(v_casa, v_g, v_f, 'Léo');
    de_novo := 'PERMITIDO (ruim)';
  exception when unique_violation then de_novo := 'negado';
  end;
  begin
    perform public.filho_cadastrar(gen_random_uuid(), v_g, gen_random_uuid(), 'X');
    fantasma := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then fantasma := 'negado';
  end;
  raise exception 'RESULTADO papel=% pode_gerir=% pessoal_criada(0)=% perfil=% registro=% cadastrar_de_novo=% casa_inexistente=%', papel, gerir, pessoal, perfil, reg, de_novo, fantasma;
end $$;
