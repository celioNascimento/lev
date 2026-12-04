import type { SupabaseClient } from '@supabase/supabase-js'
import { diaDeHoje } from '@/lib/financas/periodo'
import type { MembroDaCasa } from '@/lib/financas/ocultar'
import type { LinhaReservada } from '@/lib/financas/reservada'
import type { OcultacoesRepo } from './ocultacoes'

// Leitura com o cliente do USUÁRIO (RLS). Gravação pelo cliente de SERVIÇO (funções do banco), só depois de conferir o acesso.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Função ainda não criada no banco (migration não aplicada): 42883 no Postgres, PGRST202 no PostgREST.
const funcaoAusente = (e: { code?: string }) => e.code === '42883' || e.code === 'PGRST202'
const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
// Coluna `tipo` de `casas` ainda não existe neste banco: a casa única é a família.
const colunaAusente = (e: { code?: string }) => e.code === '42703'

// Lançamentos que outra pessoa da casa escondeu de quem lê: só valor, data, tipo, conta, moeda e parcela (sem nome nem categoria).
// Atenção: esta chamada não passa pelo filtro de espaço (Meu/Família/Tudo): quem usa filtra pelas contas do espaço.
export async function listarReservadas(db: SupabaseClient, desdeISO: string): Promise<LinhaReservada[]> {
  const { data, error } = await db.rpc('lancamentos_reservados', { p_desde: desdeISO })
  if (error) {
    if (funcaoAusente(error)) return []
    falha('ler os lançamentos reservados', error)
  }
  return ((data ?? []) as LinhaReservada[]).map((l) => ({
    id: String(l.id),
    conta_id: String(l.conta_id),
    valor: l.valor,
    tipo: l.tipo === 'CREDIT' ? 'CREDIT' : 'DEBIT',
    data: String(l.data),
    parcela_atual: l.parcela_atual === null ? null : Number(l.parcela_atual),
    parcela_total: l.parcela_total === null ? null : Number(l.parcela_total),
    moeda: l.moeda ? String(l.moeda) : null,
    fatura_mes_previsto: l.fatura_mes_previsto ? String(l.fatura_mes_previsto) : null,
    manual: Boolean(l.manual),
  }))
}

// Ocultações da PRÓPRIA pessoa ainda valendo: { id da ocultação: dia em que reaparece }. A tabela só devolve as dela (RLS), então quem
// foi escondido de uma compra nunca recebe nada aqui. Sem a tabela (migration não aplicada), é como se não houvesse.
export async function listarOcultacoesAtivas(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('ocultacoes_transacao').select('id, ate').gt('ate', diaDeHoje()).limit(5000)
  if (error) {
    if (tabelaAusente(error)) return {}
    falha('ler as ocultações', error)
  }
  return Object.fromEntries((data ?? []).map((o) => [String(o.id), String(o.ate)]))
}

// Entre estes lançamentos, os que a própria pessoa escondeu e ainda estão escondidos (para os bloqueios de tag, projeto e regra por nome).
export async function ocultasDaPessoaEntre(db: SupabaseClient, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return []
  const [t, ativas] = await Promise.all([db.from('transacoes_bancarias').select('id, oculta_id').in('id', ids), listarOcultacoesAtivas(db)])
  if (t.error) falha('conferir as compras ocultas', t.error)
  return (t.data ?? []).filter((l) => l.oculta_id && ativas[String(l.oculta_id)]).map((l) => String(l.id))
}

function mensagemDeRegra(erro: { message?: string }): string | null {
  // Só as mensagens que escrevemos ("LEV: ...") vão para a tela; o resto é detalhe interno.
  const msg = erro.message ?? ''
  return msg.startsWith('LEV:') ? msg.slice(4).trim() : null
}

export function criarOcultacoesRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): OcultacoesRepo {
  return {
    async lancamento(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('casa_id, descricao, conta_id, parcela_atual, parcela_total').eq('id', id).maybeSingle()
      if (error) falha('ler o lançamento', error)
      if (!data) return null
      // `casas` não é filtrada pelo espaço: diz de que tipo é a casa do lançamento (só a Família se oculta).
      const casa = await usuarioDb.from('casas').select('tipo').eq('id', data.casa_id).maybeSingle()
      if (casa.error && !colunaAusente(casa.error)) falha('conferir a casa do lançamento', casa.error)
      const familia = casa.error ? true : casa.data?.tipo === 'familia'
      return {
        casaId: String(data.casa_id),
        casaTipo: familia ? ('familia' as const) : ('pessoal' as const),
        descricao: String(data.descricao),
        contaId: String(data.conta_id),
        parcela: data.parcela_atual && data.parcela_total ? { atual: Number(data.parcela_atual), total: Number(data.parcela_total) } : null,
      }
    },
    async ocultar(d) {
      const { error } = await servicoDb.rpc('ocultar_lancamento', {
        p_transacao: d.transacaoId,
        p_quem: usuarioId,
        p_casa_toda: d.casaToda,
        p_usuarios: d.usuarios,
        p_ate: d.ate,
        p_chave_ts: d.chave,
        p_executar: true,
      })
      if (error) {
        const msg = mensagemDeRegra(error)
        if (msg) return { ok: false as const, erro: msg }
        falha('ocultar o lançamento', error)
      }
      return { ok: true as const }
    },
    async mostrar(transacaoId) {
      const { error } = await servicoDb.rpc('mostrar_lancamento', { p_transacao: transacaoId, p_quem: usuarioId })
      if (error) {
        const msg = mensagemDeRegra(error)
        if (msg) return { ok: false as const, erro: msg }
        falha('mostrar o lançamento', error)
      }
      return { ok: true as const }
    },
    async ocultacaoDe(transacaoId) {
      const t = await usuarioDb.from('transacoes_bancarias').select('oculta_id').eq('id', transacaoId).maybeSingle()
      if (t.error) falha('ler o lançamento', t.error)
      const ocultaId = t.data?.oculta_id ? String(t.data.oculta_id) : null
      if (!ocultaId) return null
      // A tabela só devolve as ocultações da própria pessoa (RLS): quem não ocultou recebe null.
      const o = await usuarioDb.from('ocultacoes_transacao').select('casa_toda, usuarios, ate').eq('id', ocultaId).maybeSingle()
      if (o.error) {
        if (tabelaAusente(o.error)) return null
        falha('ler a ocultação', o.error)
      }
      if (!o.data) return null
      const ate = String(o.data.ate)
      // Já passou o dia de reaparecer: não há mais nada escondido.
      if (ate <= diaDeHoje()) return null
      return { ate, casaToda: Boolean(o.data.casa_toda), usuarios: ((o.data.usuarios ?? []) as unknown[]).map(String) }
    },
    async membros(casaId): Promise<MembroDaCasa[]> {
      // A função do banco só responde a quem é da casa (com 2º fator); quem ainda não pôs o nome vem com nome nulo.
      const { data, error } = await usuarioDb.rpc('membros_da_casa', { p_casa: casaId })
      if (error) {
        if (funcaoAusente(error)) return []
        falha('ler as pessoas da casa', error)
      }
      return ((data ?? []) as { user_id: string; nome: string | null }[])
        .filter((m) => String(m.user_id) !== usuarioId)
        .map((m) => ({ id: String(m.user_id), nome: m.nome ? String(m.nome) : null }))
    },
  }
}
