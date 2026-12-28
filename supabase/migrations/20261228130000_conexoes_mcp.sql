-- Levia: conexões do Claude (e de outros clientes OAuth) ao servidor MCP do Levia (docs/passagem-mcp.md, PR 2).
-- Cada adulto conecta o próprio Claude: o Supabase (servidor OAuth 2.1) leva a pessoa à tela de consentimento do Levia, ela entra com
-- senha + código, escolhe "só leitura" ou "leitura e escrita" e aprova. O servidor guarda aqui a conexão e a escolha, porque o
-- servidor OAuth do Supabase não tem escopos próprios. A rota MCP (PR 3) acha a conexão pelo `client_id` e pelo dono do token.
--
-- O que muda no banco: UMA tabela nova (conexoes_mcp). Nenhuma tabela existente é alterada e nenhum dado existente é lido ou alterado.
--
-- Proteção (mesmo padrão de chaves_muse): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava, depois de conferir a sessão (consentir, listar, desligar) ou o token (usar).
--
-- Privacidade: guarda só o nome que o cliente deu a si mesmo e o endereço (host) para onde o login volta. Nenhum token, IP ou e-mail.
-- Retenção: conexão desligada fica 30 dias (histórico) e depois é apagada pelo próprio servidor. A conta apagada leva as conexões junto.

create table public.conexoes_mcp (
  id uuid primary key default gen_random_uuid(),
  -- De quem é a conexão (só adulto com segundo fator, conferido pelo servidor ao consentir).
  user_id uuid not null references auth.users (id) on delete cascade,
  -- A casa Família que a conexão enxerga. Se a casa for apagada, a conexão vai junto.
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- O cliente OAuth registrado no Supabase (o Claude registra o próprio).
  client_id uuid not null,
  nome_do_cliente text not null check (btrim(nome_do_cliente) <> '' and char_length(nome_do_cliente) <= 80),
  host_do_retorno text not null check (btrim(host_do_retorno) <> '' and char_length(host_do_retorno) <= 255),
  permissao text not null default 'leitura' check (permissao in ('leitura', 'leitura_e_escrita')),
  criada_em timestamptz not null default now(),
  ultimo_uso_em timestamptz,
  desligada_em timestamptz,
  check (ultimo_uso_em is null or ultimo_uso_em >= criada_em),
  check (desligada_em is null or desligada_em >= criada_em)
);

alter table public.conexoes_mcp enable row level security;
revoke all on public.conexoes_mcp from anon, authenticated;

-- No máximo uma conexão ativa por pessoa e cliente (reconectar atualiza a mesma).
create unique index conexoes_mcp_ativa_idx on public.conexoes_mcp (user_id, client_id) where desligada_em is null;
create index conexoes_mcp_casa_id_idx on public.conexoes_mcp (casa_id);
