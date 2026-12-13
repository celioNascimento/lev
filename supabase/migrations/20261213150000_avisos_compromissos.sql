-- Levia: avisos de compromisso no celular (docs/passagem-avisos-compromissos.md, PR 2).
--
-- O que muda no banco: SÓ DUAS TABELAS NOVAS. Nenhuma tabela existente é alterada e nenhum dado existente é lido ou mexido.
--
-- 1) avisos_preferencias: o que cada pessoa quer receber no celular. Uma linha por pessoa (vale para todos os celulares dela).
--    SEM LINHA = TUDO LIGADO (quem já recebe o aviso de contas continua recebendo). As três chaves (decisão do Célio, 13/12):
--      contas       = avisos de contas a pagar (aparecem no aviso das 8h);
--      compromissos = "1 hora antes" e véspera dos compromissos;
--      resumo       = se os compromissos do dia entram no aviso das 8h.
--    A pessoa lê a própria linha pelo banco (RLS); a gravação é só pelo servidor, depois de conferir quem está logado.
--
-- 2) avisos_compromissos_enviados: o que já foi avisado, para o cron de 5 minutos nunca repetir um aviso.
--    Guarda só quem (user_id) e uma chave de texto (ex.: "uma_hora:<compromisso>:2026-12-14"); nunca o texto do aviso, o título ou a hora.
--    Ninguém de fora lê nem grava: sem nenhuma permissão para anon e authenticated; só o servidor (chave de serviço).
--    O servidor apaga as linhas com mais de 7 dias (a chave só importa até o dia do compromisso).
--
-- Apagar a conta da pessoa leva as duas linhas junto (on delete cascade).
-- LGPD: dado de uso do aviso (preferência e controle de envio), sem conteúdo dos compromissos. Entra no inventário na PR 4.

create table public.avisos_preferencias (
  user_id uuid primary key references auth.users (id) on delete cascade,
  contas boolean not null default true,
  compromissos boolean not null default true,
  resumo boolean not null default true,
  atualizado_em timestamptz not null default now()
);

alter table public.avisos_preferencias enable row level security;

revoke all on public.avisos_preferencias from anon, authenticated;
grant select on public.avisos_preferencias to authenticated;

-- A pessoa só enxerga a própria linha. Escrita: nenhuma policy e nenhum grant (só o servidor grava).
create policy avisos_preferencias_ver on public.avisos_preferencias
  for select to authenticated
  using (user_id = (select auth.uid()));

create table public.avisos_compromissos_enviados (
  user_id uuid not null references auth.users (id) on delete cascade,
  chave text not null check (char_length(chave) between 1 and 120),
  enviado_em timestamptz not null default now(),
  primary key (user_id, chave)
);

create index avisos_compromissos_enviados_enviado_em_idx on public.avisos_compromissos_enviados (enviado_em);

alter table public.avisos_compromissos_enviados enable row level security;
revoke all on public.avisos_compromissos_enviados from anon, authenticated;
-- Sem nenhuma policy e sem nenhum grant de propósito.
