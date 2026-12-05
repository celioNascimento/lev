-- Lev: consentimento do Open Finance (docs/passagem-lgpd.md, PR 2b).
-- Cada conexão bancária passa a poder ter o consentimento de quem a conectou (tabela `consentimentos`, tipo novo
-- 'open_finance', ligado à conexão). Retirar o consentimento PAUSA a leitura da conexão: o Lev para de ler o banco, e o que já
-- foi lido continua onde está (o que fazer com esses dados é decisão da exclusão de conta, PR 4).
--
-- O que muda:
--  - consentimentos: aceita o tipo 'open_finance' e a origem 'conexao_bancaria'; nova coluna `conexao_id`
--    (on delete set null: apagar a conexão deixa a prova sem identificar nada).
--  - o índice único do PR 2a passa a valer só para os tipos que não são do Open Finance (uma pessoa pode consentir em várias
--    conexões na mesma versão); o Open Finance ganha o seu, por pessoa e conexão.
--  - conexoes_bancarias: nova coluna `leitura_pausada_em` (nula = lendo normalmente). Nenhum dado existente é alterado:
--    toda conexão de hoje continua com a coluna nula e continua sendo lida.

alter table public.consentimentos drop constraint consentimentos_tipo_check;
alter table public.consentimentos add constraint consentimentos_tipo_check
  check (tipo in ('termos_privacidade', 'responsavel_menor', 'open_finance'));

alter table public.consentimentos drop constraint consentimentos_origem_check;
alter table public.consentimentos add constraint consentimentos_origem_check
  check (origem in ('tela_de_aceite', 'convite', 'cadastro_filho', 'renovacao_do_responsavel', 'conexao_bancaria'));

alter table public.consentimentos add column conexao_id uuid references public.conexoes_bancarias (id) on delete set null;
create index consentimentos_conexao_id_idx on public.consentimentos (conexao_id);

drop index public.consentimentos_aceite_vigente_idx;
create unique index consentimentos_aceite_vigente_idx
  on public.consentimentos (user_id, tipo, versao)
  where revogado_em is null and user_id is not null and tipo <> 'open_finance';

create unique index consentimentos_open_finance_vigente_idx
  on public.consentimentos (user_id, conexao_id)
  where tipo = 'open_finance' and revogado_em is null and user_id is not null and conexao_id is not null;

alter table public.conexoes_bancarias add column leitura_pausada_em timestamptz;
