import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const pasta = join(process.cwd(), 'supabase', 'migrations')
const arquivos = readdirSync(pasta).filter((f) => f.endsWith('.sql'))
const sql = arquivos.map((f) => ({ f, texto: readFileSync(join(pasta, f), 'utf8') }))

describe('migrations', () => {
  it('existe ao menos uma migration', () => {
    expect(arquivos.length).toBeGreaterThan(0)
  })

  it('toda tabela criada em public liga o RLS na mesma migration', () => {
    for (const { f, texto } of sql) {
      const tabelas = [...texto.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map((m) => m[1])
      for (const t of tabelas) {
        const liga = new RegExp(`alter table public\\.${t} enable row level security`, 'i')
        expect(liga.test(texto), `${f}: tabela ${t} sem RLS`).toBe(true)
      }
    }
  })

  it('nenhuma função SECURITY DEFINER fica sem search_path fixo', () => {
    for (const { f, texto } of sql) {
      const funcoes = texto.split(/create (?:or replace )?function/i).slice(1)
      for (const corpo of funcoes) {
        if (/security definer/i.test(corpo)) {
          expect(/set search_path\s*=\s*''/i.test(corpo), `${f}: security definer sem search_path`).toBe(true)
        }
      }
    }
  })

  it('nada é liberado para o papel anon', () => {
    for (const { f, texto } of sql) {
      expect(/grant [^;]*\bto\b[^;]*\banon\b/i.test(texto), `${f}: grant para anon`).toBe(false)
    }
  })

  it('migrations só acrescentam: sem drop table, drop column, truncate ou delete', () => {
    for (const { f, texto } of sql) {
      if (f < '20261128150000') continue // as anteriores já foram revisadas
      let semComentarios = texto.replace(/--.*$/gm, '')
      // Exceção nomeada: mover uma conta de espaço desfaz as tags e os gastos de projeto que ficariam entre dois espaços.
      // Só roda quando a pessoa confirma (a função faz uma prévia sem gravar antes); nenhum outro delete é aceito.
      // A migration de categorias de renda reescreve essa mesma função (só para copiar a natureza das regras): mesma exceção.
      if (f === '20261201230000_mover_conta_de_espaco.sql' || f === '20261202233924_categorias_de_renda.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(tag_transacao|projeto_gastos)\b/gi, '')
      }
      // Dividir lançamentos: regravar uma divisão troca as partes que ela mesma já tinha (só nesta tabela nova, e só quando a pessoa
      // salva); a função de mover conta é reescrita com as mesmas exceções de antes, mais levar as divisões junto.
      if (f === '20261203000000_dividir_lancamentos.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(tag_transacao|projeto_gastos|divisoes_transacao)\b/gi, '')
      }
      // Presente oculto: "mostrar de novo" apaga só a ocultação que a própria pessoa criou (tabela nova desta migration);
      // as linhas dos lançamentos não são tocadas (só perdem a ligação com a ocultação).
      if (f === '20261203230000_presente_oculto.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.ocultacoes_transacao\b/gi, '')
      }
      // Mesma ideia para mover um projeto: os gastos reais ligados a ele saem (as compras ficam no espaço de origem).
      if (f === '20261201233000_mover_projeto_de_espaco.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.projeto_gastos\b/gi, '')
      }
      // Cofre da Família: quando alguém sai da casa, o gatilho apaga só o envelope da chave dessa pessoa (tabela nova desta migration).
      if (f === '20261204170000_cofre_familia.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.cofre_chave_casa\b/gi, '')
      }
      // Gestão da família: tirar uma pessoa da família apaga só a linha dela em casa_membros, dentro de uma função que só o servidor chama
      // (depois de conferir que quem pede é adulto autorizado) e que nunca deixa a casa sem adulto autorizado.
      if (f === '20261204260000_gestao_da_familia.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.casa_membros\b/gi, '')
      }
      // Tablet da família: desligar um tablet apaga só a linha dele em casa_membros (papel 'quadro', conferido na própria função), numa função
      // que só o servidor chama depois de confirmar que quem pede é adulto autorizado a gerir a casa.
      if (f === '20261204152936_tablet_da_familia.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.casa_membros\b/gi, '')
      }
      // Excluir a própria conta (LGPD, PR 4): os deletes ficam dentro da função excluir_conta_executar, que só a chave de serviço executa, só
      // para uma pessoa que pediu a exclusão e deixou passar os 30 dias de carência, tudo ou nada. Apagam: a Família sem ninguém (casas),
      // a chave e os itens do cofre de quem sai, convites e códigos de tablet dela que ninguém usou, e a participação dela nas famílias.
      if (f === '20261206100000_lgpd_exclusao_conta.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(casas|cofre_chave_casa|cofre_itens|casa_convites|casa_tablet_codigos|casa_membros)\b/gi, '')
      }
      // Perfil dormente (PR 4): a mesma função excluir_conta_executar, recriada com os mesmos deletes da versão de 20261206100000 (só serviço,
      // só depois da carência); a única mudança é que filho sem acesso (dormente) nunca vira herdeiro da Família.
      if (f === '20261216220000_exclusao_ignora_dormente.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(casas|cofre_chave_casa|cofre_itens|casa_convites|casa_tablet_codigos|casa_membros)\b/gi, '')
      }
      // Retenção (LGPD, PR 6): os deletes ficam dentro da função retencao_executar, que só a chave de serviço executa, com prazos vindos do
      // código (mínimo 1 dia, conferido na função) e, por padrão, só em modo contagem. Apagam só o que passou do prazo de guarda.
      if (f === '20261208100000_lgpd_retencao.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(casa_convites|casa_tablet_codigos|cofre_itens|quadro_tarefas|quadro_pedidos|exclusoes_conta|consentimentos|solicitacoes_titular)\b/gi, '')
      }
      // Contador de pedidos do Muse: o único delete é a limpeza, dentro da função muse_contar_pedido (só a chave de serviço executa), que apaga
      // da tabela nova muse_contador só as contagens com mais de 1 hora (não guardam nada além de id da chave, minuto e total).
      if (f === '20261212230000_muse_contador.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.muse_contador\b/gi, '')
      }
      // Contador de chamadas do conector do Claude (docs/passagem-mcp.md, PR 3): mesmo desenho do muse_contador. O único delete é a limpeza,
      // dentro da função mcp_contar_chamada (só a chave de serviço executa), das contagens com mais de 1 hora.
      if (f === '20261228140000_mcp_contador.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.mcp_contador\b/gi, '')
      }
      // Limite de mudanças diretas no Quadro pelo Claude (docs/passagem-mcp.md, PR 5): mesmo desenho. O único delete é a limpeza, dentro da função
      // mcp_contar_escrita (só a chave de serviço executa), das contagens com mais de 2 horas.
      if (f === '20261228160000_mcp_escritas.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.mcp_escritas\b/gi, '')
      }
      // Aparelhos do widget (PR 5): o único delete apaga UMA sessão do Supabase (auth.sessions), dentro da função encerrar_sessao_widget, que só a
      // chave de serviço executa e que confere que a sessão é da pessoa informada. É como se revoga o acesso de um aparelho perdido.
      if (f === '20261209100000_aparelhos_widget.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+auth\.sessions\b/gi, '')
      }
      // Conciliação manual × banco (PR 2): os deletes ficam dentro da função consolidar_lancamento_manual, que só a chave de serviço executa,
      // depois que a pessoa confirma "é o mesmo". Apagam só o que passou para o lançamento do banco (categoria, observação, ajustes, fatura,
      // projeto) e o próprio lançamento manual (sempre com a trava `manual`); nenhum outro delete é aceito.
      if (f === '20261212200000_conciliacao_manual_banco.sql') {
        semComentarios = semComentarios.replace(/delete\s+from\s+public\.(regras_categoria|notas_transacao|ajustes_caixa|compras_fatura|projeto_gastos|transacoes_bancarias)\b/gi, '')
      }
      expect(/\b(drop\s+table|drop\s+column|truncate|delete\s+from)\b/i.test(semComentarios), `${f}: comando destrutivo`).toBe(false)
    }
  })

  it('a função de excluir conta só roda com a chave de serviço', () => {
    const texto = sql.find((x) => x.f === '20261206100000_lgpd_exclusao_conta.sql')?.texto ?? ''
    expect(/revoke all on function public\.excluir_conta_executar\(uuid, boolean\) from public, anon, authenticated/i.test(texto)).toBe(true)
    expect(/grant execute on function public\.excluir_conta_executar\(uuid, boolean\) to service_role/i.test(texto)).toBe(true)
  })

  it('pedidos do titular: tabela só do servidor, sem política e sem função nova', () => {
    const texto = sql.find((x) => x.f === '20261207100000_lgpd_solicitacoes_titular.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    expect(/alter table public\.solicitacoes_titular enable row level security/i.test(semComentarios)).toBe(true)
    expect(/revoke all on public\.solicitacoes_titular from anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/create policy/i.test(semComentarios)).toBe(false)
    expect(/create (?:or replace )?function/i.test(semComentarios)).toBe(false)
    // Quem apaga o login não leva o pedido junto: a ligação com a pessoa vira nula.
    expect((semComentarios.match(/on delete set null/gi) ?? []).length).toBe(3)
    expect(/on delete cascade/i.test(semComentarios)).toBe(false)
  })

  it('retenção: a função só roda com a chave de serviço e a tabela de execuções é só do servidor', () => {
    const texto = sql.find((x) => x.f === '20261208100000_lgpd_retencao.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    expect(/revoke all on function public\.retencao_executar\(jsonb, boolean\) from public, anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/grant execute on function public\.retencao_executar\(jsonb, boolean\) to service_role/i.test(semComentarios)).toBe(true)
    expect(/alter table public\.retencao_execucoes enable row level security/i.test(semComentarios)).toBe(true)
    expect(/revoke all on public\.retencao_execucoes from anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/create policy/i.test(semComentarios)).toBe(false)
    expect(/security definer/i.test(semComentarios) && /set search_path = ''/i.test(semComentarios)).toBe(true)
  })

  it('push do widget (PR 6a): só duas colunas novas na tabela do servidor, sem política nova nem comando destrutivo', () => {
    const texto = sql.find((x) => x.f === '20261209110000_aparelhos_widget_fcm.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    expect(/alter table public\.aparelhos_widget\s+add column if not exists fcm_token text,\s+add column if not exists fcm_token_em timestamptz/i.test(semComentarios)).toBe(true)
    expect(/create policy|grant\s|drop\s/i.test(semComentarios)).toBe(false)
    expect(/char_length\(fcm_token\) between 20 and 4096/i.test(semComentarios)).toBe(true)
  })

  it('aparelhos do widget: tabela só do servidor, sem IP, e a função que encerra a sessão só roda com a chave de serviço', () => {
    const texto = sql.find((x) => x.f === '20261209100000_aparelhos_widget.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    expect(/alter table public\.aparelhos_widget enable row level security/i.test(semComentarios)).toBe(true)
    expect(/revoke all on public\.aparelhos_widget from anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/create policy/i.test(semComentarios)).toBe(false)
    // Decisão de 06/12: o IP não é guardado.
    expect(/\bip\b|inet|endereco_ip/i.test(semComentarios)).toBe(false)
    expect(/revoke all on function public\.encerrar_sessao_widget\(uuid, uuid\) from public, anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/grant execute on function public\.encerrar_sessao_widget\(uuid, uuid\) to service_role/i.test(semComentarios)).toBe(true)
    expect(/security definer/i.test(semComentarios) && /set search_path = ''/i.test(semComentarios)).toBe(true)
    // Só apaga a sessão da pessoa informada (e nada além de auth.sessions).
    expect(/delete from auth\.sessions where id = p_sessao and user_id = p_user/i.test(semComentarios)).toBe(true)
    expect((semComentarios.match(/delete\s+from/gi) ?? []).length).toBe(1)
  })

  it('avisos entre adultos (PR 2): coluna nova opcional, tabela só do servidor, sem política, sem função e sem comando destrutivo', () => {
    const texto = sql.find((x) => x.f === '20261216140000_muse_avisos_adultos.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    // A única alteração numa tabela existente: uma coluna nova, nula nas linhas antigas, e a regra que trava só o que não pode existir.
    expect(/alter table public\.quadro_compromissos\s+add column para_quem uuid references auth\.users \(id\) on delete set null;/i.test(semComentarios)).toBe(true)
    expect(/add constraint quadro_compromissos_para_quem_check check \(para_quem is null or \(so_adultos and not para_todos\)\)/i.test(semComentarios)).toBe(true)
    const alteradas = [...semComentarios.matchAll(/alter table public\.(\w+)/gi)].map((m) => m[1].toLowerCase())
    expect(alteradas.filter((t) => t !== 'muse_avisos')).toEqual(['quadro_compromissos', 'quadro_compromissos'])
    // A tabela nova: só o servidor lê e grava.
    expect(/create table public\.muse_avisos\b/i.test(semComentarios)).toBe(true)
    expect(/alter table public\.muse_avisos enable row level security/i.test(semComentarios)).toBe(true)
    expect(/revoke all on public\.muse_avisos from anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/create policy|\bgrant\b/i.test(semComentarios)).toBe(false)
    expect(/create (?:or replace )?function|security definer/i.test(semComentarios)).toBe(false)
    // O compromisso apagado não leva o aviso (ele vira nulo); conta e casa apagadas levam.
    expect(/compromisso_id uuid references public\.quadro_compromissos \(id\) on delete set null/i.test(semComentarios)).toBe(true)
    expect(/user_id uuid not null references auth\.users \(id\) on delete cascade/i.test(semComentarios)).toBe(true)
    expect(/casa_id uuid not null references public\.casas \(id\) on delete cascade/i.test(semComentarios)).toBe(true)
    // Não duplica, e só o cancelado guarda texto (nunca o local).
    expect(/unique \(user_id, compromisso_id, versao\)/i.test(semComentarios)).toBe(true)
    expect(/tipo in \('criado', 'alterado', 'cancelado'\)/i.test(semComentarios)).toBe(true)
    expect(/tipo = 'cancelado' and titulo is not null and dia is not null/i.test(semComentarios)).toBe(true)
    expect(/\blocal\b/i.test(semComentarios.split(/create table public\.muse_avisos/i)[1] ?? '')).toBe(false)
    expect(/\b(drop\s+table|drop\s+column|truncate|delete\s+from)\b/i.test(semComentarios)).toBe(false)
  })

  it('conciliação manual × banco: tabelas só de leitura para a casa, função só da chave de serviço e deletes travados', () => {
    const texto = sql.find((x) => x.f === '20261212200000_conciliacao_manual_banco.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    for (const t of ['lancamentos_consolidados', 'pares_recusados']) {
      expect(new RegExp(`alter table public\\.${t} enable row level security`, 'i').test(semComentarios), `${t} sem RLS`).toBe(true)
      expect(new RegExp(`revoke all on public\\.${t} from anon, authenticated`, 'i').test(semComentarios), `${t} sem revoke`).toBe(true)
      expect(new RegExp(`grant select on public\\.${t} to authenticated`, 'i').test(semComentarios), `${t} sem leitura`).toBe(true)
    }
    // Só políticas de leitura (select) e nenhuma escrita liberada para o navegador.
    expect((semComentarios.match(/create policy/gi) ?? []).length).toBe(2)
    expect((semComentarios.match(/for select to authenticated/gi) ?? []).length).toBe(2)
    expect(/grant\s+(insert|update|delete|all)/i.test(semComentarios)).toBe(false)
    // A função: só o servidor executa, com search_path fixo.
    expect(/revoke all on function public\.consolidar_lancamento_manual\(uuid, uuid, uuid, boolean\) from public, anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/grant execute on function public\.consolidar_lancamento_manual\(uuid, uuid, uuid, boolean\) to service_role/i.test(semComentarios)).toBe(true)
    expect(/security definer/i.test(semComentarios) && /set search_path = ''/i.test(semComentarios)).toBe(true)
    // Prévia por padrão: só grava com p_executar = true.
    expect(/p_executar boolean default false/i.test(semComentarios)).toBe(true)
    expect(/if p_executar then/i.test(semComentarios)).toBe(true)
    // O único delete do lançamento é o do manual, com a trava `manual` e a casa informada.
    expect((semComentarios.match(/delete from public\.transacoes_bancarias/gi) ?? []).length).toBe(1)
    expect(/delete from public\.transacoes_bancarias where id = p_manual and manual and casa_id = p_casa/i.test(semComentarios)).toBe(true)
    // Nenhum outro comando destrutivo além dos deletes nomeados.
    expect(/\b(drop\s+table|drop\s+column|truncate)\b/i.test(semComentarios)).toBe(false)
    expect(/\bdelete\s+from\s+public\.(?!regras_categoria|notas_transacao|ajustes_caixa|compras_fatura|projeto_gastos|transacoes_bancarias)/i.test(semComentarios)).toBe(false)
    // Nenhuma tabela existente é alterada.
    expect(/alter table/gi.test(semComentarios.replace(/alter table public\.(lancamentos_consolidados|pares_recusados) enable row level security;/gi, ''))).toBe(false)
  })

  it('compromissos dos filhos (PR 2): tabela nova só de leitura, coluna com padrão, função reescrita igual para quem não tem filhos e sem comando destrutivo', () => {
    const texto = sql.find((x) => x.f === '20261216230000_compromissos_dos_filhos.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    // A única alteração numa tabela existente: o interruptor dos pais, falso nas fichas que já existem.
    const alteradas = [...semComentarios.matchAll(/alter table public\.(\w+)/gi)].map((m) => m[1].toLowerCase())
    expect(alteradas.filter((t) => t !== 'quadro_compromisso_filhos')).toEqual(['filho_fichas'])
    expect(/alter table public\.filho_fichas\s+add column compromissos_liberados boolean not null default false;/i.test(semComentarios)).toBe(true)
    // A tabela nova: RLS, leitura só pelo select e nenhuma escrita para o navegador (só o servidor grava).
    expect(/create table public\.quadro_compromisso_filhos\b/i.test(semComentarios)).toBe(true)
    expect(/revoke all on public\.quadro_compromisso_filhos from anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/grant select on public\.quadro_compromisso_filhos to authenticated/i.test(semComentarios)).toBe(true)
    expect(/grant\s+(insert|update|delete|all)/i.test(semComentarios)).toBe(false)
    expect((semComentarios.match(/create policy/gi) ?? []).length).toBe(1)
    expect(/for select to authenticated/i.test(semComentarios)).toBe(true)
    // Some junto com o compromisso e com o filho (ou a casa).
    expect(/compromisso_id uuid not null references public\.quadro_compromissos \(id\) on delete cascade/i.test(semComentarios)).toBe(true)
    expect(/foreign key \(casa_id, filho_id\) references public\.casa_membros \(casa_id, user_id\) on delete cascade/i.test(semComentarios)).toBe(true)
    // O gatilho confere papel, casa e "só adultos, não para todos"; a função de ver mantém a regra antiga e as mesmas permissões.
    expect(/m\.papel = 'filho'/i.test(semComentarios)).toBe(true)
    expect(/c\.so_adultos and not c\.para_todos/i.test(semComentarios)).toBe(true)
    expect(/create or replace function public\.posso_ver_compromisso\(p_id uuid\)/i.test(semComentarios)).toBe(true)
    expect(/ficha\.compromissos_liberados/i.test(semComentarios)).toBe(true)
    expect(/revoke all on function public\.posso_ver_compromisso\(uuid\) from public, anon;/i.test(semComentarios)).toBe(true)
    expect(/grant execute on function public\.posso_ver_compromisso\(uuid\) to authenticated;/i.test(semComentarios)).toBe(true)
    // A regra de antes continua inteira no ramo "sem filhos".
    expect(/\(not c\.so_adultos or public\.meu_papel_na_casa\(c\.casa_id\) = 'adulto'\)/i.test(semComentarios)).toBe(true)
    expect(/c\.criado_por = \(select auth\.uid\(\)\)\s+or c\.para_todos\s+or exists \(select 1 from public\.quadro_convites v/i.test(semComentarios)).toBe(true)
    expect(/\b(drop\s+table|drop\s+column|truncate|delete\s+from)\b/i.test(semComentarios)).toBe(false)
  })

  it('pedidos de alteração (PR 5): só colunas novas opcionais com padrão, gatilho de conferência e sem comando destrutivo', () => {
    const texto = sql.find((x) => x.f === '20261216240000_pedidos_de_alteracao.sql')?.texto ?? ''
    const semComentarios = texto.replace(/--.*$/gm, '')
    // Única tabela alterada: quadro_pedidos, só com colunas novas; os pedidos de hoje ficam 'novo'.
    expect([...semComentarios.matchAll(/alter table public\.(\w+)/gi)].map((m) => m[1].toLowerCase())).toEqual(['quadro_pedidos', 'quadro_pedidos'])
    expect(/add column tipo text not null default 'novo' check \(tipo in \('novo', 'mudar', 'cancelar'\)\)/i.test(semComentarios)).toBe(true)
    expect(/add column alvo_id uuid references public\.quadro_compromissos \(id\) on delete set null/i.test(semComentarios)).toBe(true)
    expect(/add column alvo_titulo text check/i.test(semComentarios)).toBe(true)
    expect(/create table/i.test(semComentarios)).toBe(false)
    expect(/create policy|\bgrant\b/i.test(semComentarios)).toBe(false)
    // O pedido 'novo' não aponta para compromisso; alteração sempre guarda o título.
    expect(/tipo = 'novo' and alvo_id is null and alvo_titulo is null/i.test(semComentarios)).toBe(true)
    expect(/tipo in \('mudar', 'cancelar'\) and alvo_titulo is not null/i.test(semComentarios)).toBe(true)
    // O gatilho: mesma casa, filho do compromisso e ficha liberada; só na criação; função só do servidor (sem execução para o navegador).
    expect(/before insert on public\.quadro_pedidos/i.test(semComentarios)).toBe(true)
    expect(/f\.filho_id = new\.filho_id/i.test(semComentarios) && /ficha\.compromissos_liberados/i.test(semComentarios) && /c\.casa_id = new\.casa_id/i.test(semComentarios)).toBe(true)
    expect(/revoke all on function public\.quadro_pedidos_alvo_confere\(\) from public, anon, authenticated/i.test(semComentarios)).toBe(true)
    expect(/\b(drop\s+table|drop\s+column|truncate|delete\s+from)\b/i.test(semComentarios)).toBe(false)
  })
})
