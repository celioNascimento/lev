-- Lev: consentimento registrado (docs/passagem-lgpd.md, PR 2a).
-- Guarda a prova de quem aceitou os Termos de Uso e a Política de Privacidade, qual versão do texto e quando.
-- Para o filho (menor de idade), quem aceita é o adulto responsável: fica registrado o titular (o filho), o responsável, a versão e a data.
--
-- Só cria uma tabela nova. Nenhuma tabela existente muda e nenhum dado existente é lido ou alterado.
--
-- Como a proteção funciona: RLS ligado e NENHUMA política, e o acesso de anon/authenticated revogado. Só o servidor (chave de
-- serviço) lê e grava, depois de conferir o login (mesmo padrão de perfis_pessoa). O navegador nunca fala direto com esta tabela.
--
-- Sobre apagar a conta (PR 4): user_id e responsavel_id usam "on delete set null". Ao apagar o login, a linha continua, sem
-- identificar ninguém (só versão, tipo, origem e datas). É a prova de que o aceite existiu; o prazo de guarda entra na retenção (PR 6).
--
-- O consentimento do Open Finance entra no PR 2b, com a própria migration (o tipo novo e a pausa da leitura).

create table public.consentimentos (
  id uuid primary key default gen_random_uuid(),
  -- Quem é o titular do aceite (para o filho, o próprio filho).
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('termos_privacidade', 'responsavel_menor')),
  -- Versão dos textos aceita (lib/legal/versoes.ts, ex.: 2026-12).
  versao text not null check (btrim(versao) <> ''),
  -- Onde o aceite aconteceu, para conferir depois.
  origem text not null check (origem in ('tela_de_aceite', 'convite', 'cadastro_filho', 'renovacao_do_responsavel')),
  -- Só no aceite do menor: o adulto responsável que aceitou por ele.
  responsavel_id uuid references auth.users (id) on delete set null,
  aceito_em timestamptz not null default now(),
  revogado_em timestamptz
);

alter table public.consentimentos enable row level security;
revoke all on public.consentimentos from anon, authenticated;

-- Um aceite vale uma vez por pessoa, tipo e versão (repetir o toque não duplica). Linhas já sem titular (conta apagada) ficam fora.
create unique index consentimentos_aceite_vigente_idx
  on public.consentimentos (user_id, tipo, versao)
  where revogado_em is null and user_id is not null;

create index consentimentos_user_id_idx on public.consentimentos (user_id);
create index consentimentos_responsavel_id_idx on public.consentimentos (responsavel_id);
