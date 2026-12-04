import type { SupabaseClient } from '@supabase/supabase-js'
import { diaLocal } from '@/lib/financas/classificar'
import type { Existente } from '@/lib/financas/importar/duplicadas'
import type { ImportacaoRepo, LoteFeito } from './importacao'
import type { Espaco } from '@/lib/espaco/espaco'
import { listarReservadas } from './ocultacoes-repo'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO e só chegam aqui depois de obterCasaId().
// A importação só cria linhas novas (importada = true, sem pluggy_id) e só apaga lotes inteiros: o que veio
// do banco ou foi lançado à mão nunca é alterado por aqui.

const PEDACO = 400
const PAGINA = 1000

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const DESDE_SEMPRE = '1970-01-01T00:00:00Z'

// As movimentações da conta que a pessoa enxerga (RLS), todas as páginas.
async function lerVisiveis(usuarioDb: SupabaseClient, contaId: string): Promise<Existente[]> {
  const saida: Existente[] = []
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await usuarioDb
      .from('transacoes_bancarias')
      .select('data, valor, id_externo')
      .eq('conta_id', contaId)
      .order('id')
      .range(de, de + PAGINA - 1)
    if (error) falha('ler as movimentações da conta', error)
    for (const l of data ?? []) saida.push({ data: diaLocal(String(l.data)), valor: Number(l.valor), idExterno: l.id_externo ? String(l.id_externo) : null })
    if (!data || data.length < PAGINA) return saida
  }
}

// Importações já feitas (mais recentes primeiro), lidas com o login da pessoa (RLS).
export async function listarLotes(usuarioDb: SupabaseClient): Promise<LoteFeito[]> {
  const { data, error } = await usuarioDb
    .from('importacoes')
    .select('id, arquivo, quantidade, criada_em, contas_bancarias(nome)')
    .order('criada_em', { ascending: false })
    .limit(100)
  if (error) falha('listar as importações', error)
  return (data ?? []).map((l) => {
    const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
    return { id: String(l.id), arquivo: String(l.arquivo), quantidade: Number(l.quantidade), criadaEm: String(l.criada_em), contaNome: String(conta?.nome ?? 'Conta') }
  })
}

export function criarImportacaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ImportacaoRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)

  async function apagarLote(loteId: string) {
    // on delete cascade: leva as movimentações do lote e, com elas, as marcas de renda.
    const { error } = await servicoDb.from('importacoes').delete().eq('id', loteId)
    if (error) falha('desfazer a importação', error)
  }

  return {
    obterCasaId: () => pers.obterCasaId(),

    async conta(contaId) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('tipo, nome, manual').eq('id', contaId).maybeSingle()
      if (error) falha('ler a conta', error)
      return data ? { tipo: data.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', nome: String(data.nome ?? 'Conta'), manual: Boolean(data.manual) } : null
    },

    async existentes(contaId) {
      const saida = await lerVisiveis(usuarioDb, contaId)
      // Lançamentos que outra pessoa escondeu de quem importa (presente oculto): a pessoa não os enxerga, mas o arquivo pode trazê-los.
      // Entram como já existentes (só valor e dia: o banco não entrega mais nada), para não nascer uma cópia visível. Conferido aqui, no servidor.
      for (const r of await listarReservadas(usuarioDb, DESDE_SEMPRE)) {
        if (r.conta_id === contaId) saida.push({ data: diaLocal(r.data), valor: Number(r.valor), idExterno: null })
      }
      return saida
    },

    async gravarLote(casaId, contaId, arquivo, linhas) {
      const { data: lote, error: erroLote } = await servicoDb
        .from('importacoes')
        .insert({ casa_id: casaId, conta_id: contaId, arquivo, quantidade: linhas.length })
        .select('id')
        .single()
      if (erroLote) falha('criar a importação', erroLote)
      const loteId = String(lote.id)
      try {
        const ids: string[] = []
        for (let i = 0; i < linhas.length; i += PEDACO) {
          const { data, error } = await servicoDb
            .from('transacoes_bancarias')
            .insert(
              linhas.slice(i, i + PEDACO).map((l) => ({
                casa_id: casaId,
                conta_id: contaId,
                descricao: l.descricao,
                valor: l.valor,
                tipo: l.tipo,
                data: l.dataISO,
                categoria: l.categoria,
                fatura_mes_previsto: l.faturaMes,
                importada: true,
                id_externo: l.idExterno,
                lote_id: loteId,
              })),
            )
            .select('id')
          if (error) falha('gravar as movimentações', error)
          // O banco devolve na ordem do insert; conferir o tamanho evita marcar renda na linha errada.
          if (!data || data.length !== Math.min(PEDACO, linhas.length - i)) throw new Error('Falha ao gravar as movimentações: resposta incompleta')
          ids.push(...data.map((d) => String(d.id)))
        }
        return { loteId, ids }
      } catch (e) {
        // Nada de lote pela metade: se uma parte falhou, apaga o lote (e o que já entrou) e repassa o erro.
        await apagarLote(loteId).catch(() => undefined)
        throw e
      }
    },

    async marcarRendas(casaId, transacaoIds) {
      const { error } = await servicoDb
        .from('ajustes_caixa')
        .upsert(transacaoIds.map((id) => ({ casa_id: casaId, transacao_id: id, tipo: 'renda', mes: null })), { onConflict: 'transacao_id,tipo' })
      if (error) falha('marcar a renda', error)
    },

    lotes: () => listarLotes(usuarioDb),

    async loteVisivel(loteId) {
      const { data, error } = await usuarioDb.from('importacoes').select('id').eq('id', loteId).maybeSingle()
      if (error) falha('ler a importação', error)
      return Boolean(data)
    },

    apagarLote,
  }
}
