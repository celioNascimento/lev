-- Lev: aparelhos do widget do Android (docs/passagem-widget-android.md, PR 5).
-- Cada aparelho que a pessoa conecta ao widget tem uma sessão própria do Supabase (criada no pareamento, com senha e código).
-- Esta tabela registra essas sessões para a pessoa ver a lista e poder revogar (ela mesma, ou um adulto da família).
--
-- O que muda no banco: UMA tabela nova (aparelhos_widget) e UMA função nova (encerrar_sessao_widget). Nenhuma tabela
-- existente é alterada e nenhum dado existente é lido ou alterado por esta migration.
--
-- Proteção (mesmo padrão de solicitacoes_titular): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava, depois de conferir o login. O navegador nunca fala direto com esta tabela.
--
-- Privacidade: NÃO guarda endereço IP (decisão de 06/12). Guarda só nome e modelo do aparelho e datas.
-- Retenção: aparelho revogado fica 30 dias (para avisar quem teve o widget cortado) e depois é apagado pelo próprio servidor.

create table public.aparelhos_widget (
  id uuid primary key default gen_random_uuid(),
  -- De quem é o widget.
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Id da sessão do Supabase (claim "session_id" do token). Não muda quando o token é renovado.
  sessao_id uuid not null unique,
  nome text not null check (btrim(nome) <> '' and char_length(nome) <= 40),
  modelo text check (modelo is null or char_length(modelo) <= 60),
  criado_em timestamptz not null default now(),
  ultimo_acesso_em timestamptz not null default now(),
  revogado_em timestamptz,
  -- Quem revogou (a própria pessoa ou um adulto da família). Nulo se a conta de quem revogou foi apagada.
  revogado_por uuid references auth.users (id) on delete set null,
  -- Quando a pessoa afetada já viu o aviso "desconectado por fulano". Só vale se foi outra pessoa que revogou.
  aviso_visto_em timestamptz,
  -- Só um aparelho revogado pode ter aviso visto.
  check (revogado_em is not null or aviso_visto_em is null)
);

alter table public.aparelhos_widget enable row level security;
revoke all on public.aparelhos_widget from anon, authenticated;

create index aparelhos_widget_user_id_idx on public.aparelhos_widget (user_id);
create index aparelhos_widget_revogado_por_idx on public.aparelhos_widget (revogado_por);

-- Encerra de verdade a sessão do Supabase (apaga a sessão e, em cascata, os tokens de renovação dela).
-- Só a chave de serviço pode chamar. Confere que a sessão é da pessoa informada, para um id trocado não derrubar a sessão de outra.
create or replace function public.encerrar_sessao_widget(p_user uuid, p_sessao uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  apagadas integer;
begin
  delete from auth.sessions where id = p_sessao and user_id = p_user;
  get diagnostics apagadas = row_count;
  return apagadas > 0;
end;
$$;

revoke all on function public.encerrar_sessao_widget(uuid, uuid) from public, anon, authenticated;
grant execute on function public.encerrar_sessao_widget(uuid, uuid) to service_role;
