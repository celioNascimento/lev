-- Lev: espaços do tipo "família" (compartilhado) e "pessoal" (só da pessoa).
-- Passo 2, parte 1A (docs/passagem-familia.md). Só ESTRUTURA, sem criar casa nova:
--   * a casa de hoje vira 'familia', sem mexer em nenhum dado dela;
--   * o aplicativo continua achando a casa como hoje (ainda existe uma só).
-- A casa pessoal de cada um vem na migration seguinte (1B), só depois que o aplicativo
-- souber escolher a casa ativa, para as gravações não pararem no meio do caminho.

alter table public.casas
  add column tipo text not null default 'familia',
  add column dono_id uuid references auth.users (id) on delete cascade;

alter table public.casas
  add constraint casas_tipo_valido check (tipo in ('familia', 'pessoal')),
  -- Pessoal tem dono; família não tem.
  add constraint casas_dono_conforme_tipo check ((tipo = 'pessoal') = (dono_id is not null));

-- Cada pessoa tem no máximo uma casa pessoal (dono_id nulo, da família, não conflita).
create unique index casas_dono_id_key on public.casas (dono_id);

-- Na casa pessoal só o próprio dono pode ser membro. Membros entram só pelo painel/SQL do
-- dono do Lev (não há política de escrita), então esta é a rede de segurança contra engano.
create function public.so_o_dono_na_casa_pessoal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
      from public.casas c
     where c.id = new.casa_id
       and c.tipo = 'pessoal'
       and c.dono_id is distinct from new.user_id
  ) then
    raise exception 'A casa pessoal só aceita o próprio dono como membro'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.so_o_dono_na_casa_pessoal() from public, anon, authenticated;

create trigger casa_membros_pessoal_so_dono
  before insert or update on public.casa_membros
  for each row execute function public.so_o_dono_na_casa_pessoal();
