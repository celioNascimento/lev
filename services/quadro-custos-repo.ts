import type { SupabaseClient } from '@supabase/supabase-js'
import { GRUPOS } from '@/lib/financas/categorias'
import { chaveDoImpacto, ocorrenciasNoMes, totalDoCusto, type Custo, type ImpactoDoCusto } from '@/lib/quadro/custo'
import type { Compromisso } from '@/lib/quadro/agenda'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { calcularEntradasDoImpacto } from './muse-orcamento-leitores'
import { carregarCategorias } from './personalizacao-repo'
import { contextoDoQuadro } from './quadro-repo'
import type { CustosRepo } from './quadro-custos'

// Custo previsto do compromisso. Leitura com o cliente do USUÁRIO (RLS: só adulto com 2º fator que enxerga o compromisso);
// gravação com o de SERVIÇO, só depois de contexto() confirmar o papel adulto, e sempre presa à casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarCustosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): CustosRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    async categorias() {
      const c = await carregarCategorias(usuarioDb)
      return [...new Set([...c.grupos, ...GRUPOS])]
    },
    async compromissoDaCasa(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_compromissos').select('id').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('conferir o compromisso', error)
      return Boolean(data)
    },
    async gravar(casaId, compromissoId, valor, categoria) {
      const { error } = await servicoDb
        .from('quadro_compromisso_custos')
        .upsert({ compromisso_id: compromissoId, casa_id: casaId, valor, categoria, atualizado_em: new Date().toISOString() }, { onConflict: 'compromisso_id' })
      if (error) falha('guardar o custo', error)
    },
    async remover(casaId, compromissoId) {
      const { error } = await servicoDb.from('quadro_compromisso_custos').delete().eq('casa_id', casaId).eq('compromisso_id', compromissoId)
      if (error) falha('tirar o custo', error)
    },
  }
}

// Os custos dos compromissos que a pessoa enxerga (RLS). Sem a tabela (migration não aplicada), vazio.
export async function listarCustos(db: SupabaseClient, casaId: string, compromissoIds: string[]): Promise<Custo[]> {
  if (compromissoIds.length === 0) return []
  const { data, error } = await db.from('quadro_compromisso_custos').select('compromisso_id, valor, categoria').eq('casa_id', casaId).in('compromisso_id', compromissoIds).limit(2000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os custos dos compromissos', error)
  }
  return (data ?? []).map((l) => ({ compromissoId: String(l.compromisso_id), valor: Number(l.valor), categoria: String(l.categoria) }))
}

// Os nomes de categoria para o campo do formulário.
export async function listarCategoriasDeCusto(db: SupabaseClient): Promise<string[]> {
  const c = await carregarCategorias(db)
  return [...new Set([...c.grupos, ...GRUPOS])]
}

// O impacto de cada custo no orçamento, mês a mês, para as ocorrências que a agenda mostra. O Levia faz a conta (a mesma do Muse).
// Falha do cálculo não derruba a agenda: sem impacto, a tela mostra só o custo.
export async function impactosDosCustos(
  db: SupabaseClient,
  casaId: string,
  hoje: string,
  ocorrencias: { dia: string; compromisso: Compromisso }[],
  custos: Custo[],
): Promise<Record<string, ImpactoDoCusto>> {
  const custoDe = new Map(custos.map((c) => [c.compromissoId, c]))
  const porMes = new Map<string, Map<string, { custo: Custo; compromisso: Compromisso }>>()
  for (const o of ocorrencias) {
    const custo = custoDe.get(o.compromisso.id)
    if (!custo) continue
    const mes = o.dia.slice(0, 7)
    if (!porMes.has(mes)) porMes.set(mes, new Map())
    porMes.get(mes)!.set(o.compromisso.id, { custo, compromisso: o.compromisso })
  }

  const filtrado = comFiltroDeEspaco(db, [casaId])
  const resultado: Record<string, ImpactoDoCusto> = {}
  for (const [mes, itens] of porMes) {
    const lista = [...itens.values()].map((i) => {
      const vezes = Math.max(1, ocorrenciasNoMes(i.compromisso, mes))
      return { ...i, vezes, total: totalDoCusto(i.custo.valor, vezes) }
    })
    try {
      const entradas = await calcularEntradasDoImpacto(filtrado, { hoje, mes, itens: lista.map((i) => ({ categoria: i.custo.categoria, valor: i.total })) })
      lista.forEach((i, k) => {
        const e = entradas[k]
        const restanteAposValor = e && e.teto !== null ? Math.round((e.teto - e.gasto - e.valor) * 100) / 100 : null
        resultado[chaveDoImpacto(i.compromisso.id, mes)] = { vezes: i.vezes, total: i.total, teto: e?.teto ?? null, restanteAposValor, cabe: restanteAposValor === null ? null : restanteAposValor >= 0 }
      })
    } catch {
      // Sem a conta, a tela mostra só o custo.
    }
  }
  return resultado
}

