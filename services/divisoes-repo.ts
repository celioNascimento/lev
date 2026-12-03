import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import type { DivisaoSalva } from '@/lib/financas/divisao'
import type { DivisoesRepo } from './divisoes'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leitura com o cliente do USUÁRIO (RLS). Gravação pelo cliente de SERVIÇO (função do banco), só depois de conferir o acesso.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

export type DivisoesSalvas = { porTransacao: Record<string, DivisaoSalva>; porChave: Record<string, DivisaoSalva> }

// Divisões salvas, para pintar os lançamentos. Se a tabela ainda não existe (migration não aplicada), nada vem dividido.
export async function listarDivisoes(db: SupabaseClient): Promise<DivisoesSalvas> {
  const { data, error } = await db.from('divisoes_transacao').select('transacao_id, chave_parcela, ordem, grupo, sub, natureza, valor, base').order('ordem').limit(10000)
  if (error) {
    if (tabelaAusente(error)) return { porTransacao: {}, porChave: {} }
    falha('ler as divisões', error)
  }
  const porTransacao: Record<string, DivisaoSalva> = {}
  const porChave: Record<string, DivisaoSalva> = {}
  for (const l of data ?? []) {
    const parte = { grupo: String(l.grupo), sub: l.sub ? String(l.sub) : null, natureza: l.natureza === 'renda' ? ('renda' as const) : ('gasto' as const), valor: Number(l.valor) }
    const mapa = l.transacao_id ? porTransacao : porChave
    const chave = String(l.transacao_id ?? l.chave_parcela)
    ;(mapa[chave] ??= { base: Number(l.base), partes: [] }).partes.push(parte)
  }
  return { porTransacao, porChave }
}

export function criarDivisoesRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): DivisoesRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async lancamento(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('descricao, valor, conta_id, categoria, data, parcela_atual, parcela_total, contas_bancarias(tipo)').eq('id', id).maybeSingle()
      if (error) falha('ler o lançamento', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (!conta) return null
      return {
        descricao: String(data.descricao),
        valor: Number(data.valor),
        contaId: String(data.conta_id),
        contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK',
        categoria: data.categoria ? String(data.categoria) : null,
        data: String(data.data),
        parcela: data.parcela_atual && data.parcela_total ? { atual: Number(data.parcela_atual), total: Number(data.parcela_total) } : null,
      }
    },
    async divisaoSalva(transacaoId, chave) {
      const colunas = 'ordem, grupo, sub, natureza, valor, base'
      const paraSalva = (linhas: { ordem: unknown; grupo: unknown; sub: unknown; natureza: unknown; valor: unknown; base: unknown }[] | null): DivisaoSalva | null =>
        linhas && linhas.length > 0
          ? { base: Number(linhas[0].base), partes: linhas.map((l) => ({ grupo: String(l.grupo), sub: l.sub ? String(l.sub) : null, natureza: l.natureza === 'renda' ? ('renda' as const) : ('gasto' as const), valor: Number(l.valor) })) }
          : null
      const propria = await usuarioDb.from('divisoes_transacao').select(colunas).eq('transacao_id', transacaoId).order('ordem')
      if (propria.error && !tabelaAusente(propria.error)) falha('ler a divisão', propria.error)
      const daTransacao = paraSalva(propria.data)
      if (daTransacao) return { divisao: daTransacao, daCompra: false }
      if (!chave) return null
      const daChave = await usuarioDb.from('divisoes_transacao').select(colunas).eq('chave_parcela', chave).order('ordem')
      if (daChave.error && !tabelaAusente(daChave.error)) falha('ler a divisão da compra', daChave.error)
      const salva = paraSalva(daChave.data)
      return salva ? { divisao: salva, daCompra: true } : null
    },
    async gravar(transacaoId, partes, chave) {
      const { error } = await servicoDb.rpc('dividir_lancamento', { p_transacao: transacaoId, p_partes: partes, p_chave: chave, p_executar: true })
      if (error) {
        // Só as mensagens que escrevemos ("LEV: ...") vão para a tela; o resto é detalhe interno.
        const msg = error.message ?? ''
        if (msg.startsWith('LEV:')) return { ok: false as const, erro: msg.slice(4).trim() }
        falha('dividir o lançamento', error)
      }
      return { ok: true as const }
    },
    async desfazer(transacaoId, chave) {
      const propria = await servicoDb.from('divisoes_transacao').delete().eq('transacao_id', transacaoId)
      if (propria.error) falha('desfazer a divisão', propria.error)
      if (chave) {
        const casaId = await pers.obterCasaId()
        if (!casaId) return
        const daCompra = await servicoDb.from('divisoes_transacao').delete().eq('casa_id', casaId).eq('chave_parcela', chave)
        if (daCompra.error) falha('desfazer a divisão da compra', daCompra.error)
      }
    },
  }
}
