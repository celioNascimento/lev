import type { SupabaseClient } from '@supabase/supabase-js'
import { GRUPOS } from '@/lib/financas/categorias'
import { comFechamentos, configEfetiva } from '@/lib/financas/fatura'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import { montarPrevisao } from '@/lib/financas/previsao'
import { rendaDoMes } from '@/lib/financas/validar'
import { semPresenteOculto } from '@/lib/muse/exclusoes'
import { acharCategoria, folhasDoMes, gastosPorCategoriaParaOMuse, impactoParaOMuse, orcamentosParaOMuse, previsaoParaOMuse, type EntradaDoImpacto, type FolhaDeGasto } from '@/lib/muse/orcamento'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { lerCaixaDoMes } from './home-mes'
import { listarCartoes, listarFaturasMes, listarTransacoes } from './financas-repo'
import { jsonDoMuse } from './muse-rotas'
import { listarOrcamentosSub } from './orcamentos-repo'
import { carregarCategorias, listarConfigCartao, listarOrcamentos, listarRenda } from './personalizacao-repo'

// Leitores do Muse para orçamento e previsão (docs/passagem-muse-orcamento.md). Como os de muse-leitores.ts, leem com a chave de SERVIÇO (sem RLS):
// toda consulta fica presa à casa da chave (casa_id vem da chave, nunca do pedido). O presente oculto é tirado ANTES de qualquer soma.
// Só sai valor agregado por categoria e por mês; nada de lançamento individual. Projetos e investimentos ficam de fora.

type Db = SupabaseClient

// Os lançamentos que a tela lê (3 meses antes do mês pedido, para pegar cartão e "gasto de outro mês"), já sem presente oculto.
export async function lerBase(db: Db, mes: string) {
  const [todas, categorias] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(mes, -3))), carregarCategorias(db)])
  return { transacoes: semPresenteOculto(todas), regras: categorias.regras, grupos: categorias.grupos }
}

export async function lerGastosPorCategoriaDoMuse(admin: SupabaseClient, e: { casaId: string; mes: string }): Promise<Record<string, unknown>[]> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const { transacoes, regras } = await lerBase(db, e.mes)
  return gastosPorCategoriaParaOMuse(folhasDoMes(transacoes, e.mes, regras))
}

export async function lerOrcamentosDoMuse(admin: SupabaseClient, e: { casaId: string; mes: string }): Promise<Record<string, unknown>[]> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const [base, orcamentos, orcamentosSub] = await Promise.all([lerBase(db, e.mes), listarOrcamentos(db), listarOrcamentosSub(db)])
  return orcamentosParaOMuse(folhasDoMes(base.transacoes, e.mes, base.regras), { orcamentos, orcamentosSub })
}

// O que a previsão precisa: lançamentos (sem presente oculto), regras, renda por mês e as datas do cartão. Mesma montagem da aba Mês.
async function lerBaseDaPrevisao(db: Db, hoje: string) {
  const mesAtual = hoje.slice(0, 7)
  const [cartoes, configUsuario, faturasDigitadas, base, rendas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarFaturasMes(db), lerBase(db, mesAtual), listarRenda(db)])
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  return { ...base, rendas, config, mesAtual }
}

// Previsão dos próximos `meses` meses (a partir do seguinte ao atual). A lista de projetos vai vazia: projetos ficam fora do Muse.
export async function lerPrevisaoDoMuse(admin: SupabaseClient, e: { casaId: string; hoje: string; meses: number }): Promise<Record<string, unknown>[]> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const b = await lerBaseDaPrevisao(db, e.hoje)
  const previsoes = []
  for (let k = 1; k <= e.meses; k++) {
    const mes = deslocarMes(b.mesAtual, k)
    previsoes.push(montarPrevisao(b.transacoes, mes, b.mesAtual, b.regras, rendaDoMes(b.rendas, mes), b.config, []))
  }
  return previsaoParaOMuse(previsoes)
}

// A conta do impacto, sem formato de resposta: serve ao Muse (abaixo) e à linha de custo do compromisso no app. Recebe o cliente já filtrado pelo
// espaço da família. Lê a base UMA vez e responde a vários valores do mesmo mês; categoria que o Levia não conhece vira nulo naquela posição.
// Mês atual ou passado: gasto e sobra de verdade (a sobra é a da aba Mês). Mês futuro: o previsto da categoria e a sobra prevista.
// O presente oculto sai antes de qualquer soma, para o Muse e para o app (Orçamentos também o deixa de fora).
export async function calcularEntradasDoImpacto(db: Db, e: { hoje: string; mes: string; itens: { categoria: string; valor: number }[] }): Promise<(EntradaDoImpacto | null)[]> {
  const mesAtual = e.hoje.slice(0, 7)

  if (e.mes > mesAtual) {
    const b = await lerBaseDaPrevisao(db, e.hoje)
    const orcamentos = await listarOrcamentos(db)
    const previsao = montarPrevisao(b.transacoes, e.mes, b.mesAtual, b.regras, rendaDoMes(b.rendas, e.mes), b.config, [])
    return e.itens.map((i) => {
      const grupo = acharCategoria(i.categoria, [...Object.keys(orcamentos), ...b.grupos, ...GRUPOS])
      if (!grupo) return null
      const gasto = previsao.porGrupo.find((l) => l.grupo === grupo)?.total ?? 0
      return { categoria: grupo, mes: e.mes, valor: i.valor, teto: orcamentos[grupo] > 0 ? orcamentos[grupo] : null, gasto, sobraDoMes: previsao.sobraPrevista }
    })
  }

  const [base, orcamentos, caixa] = await Promise.all([lerBase(db, e.mes), listarOrcamentos(db), lerCaixaDoMes(db, e.mes, e.hoje, semPresenteOculto)])
  const folhas: FolhaDeGasto[] = folhasDoMes(base.transacoes, e.mes, base.regras)
  return e.itens.map((i) => {
    const grupo = acharCategoria(i.categoria, [...Object.keys(orcamentos), ...base.grupos, ...folhas.map((f) => f.grupo), ...GRUPOS])
    if (!grupo) return null
    const gasto = folhas.filter((f) => f.grupo === grupo).reduce((s, f) => s + f.total, 0)
    return { categoria: grupo, mes: e.mes, valor: i.valor, teto: orcamentos[grupo] > 0 ? orcamentos[grupo] : null, gasto, sobraDoMes: caixa.sobrou }
  })
}

// Quanto um valor pesa no orçamento de uma categoria num mês. O Levia faz a conta; o Muse só explica.
export async function lerImpactoDoMuse(admin: SupabaseClient, e: { casaId: string; hoje: string; categoria: string; valor: number; mes: string }): Promise<Response | Record<string, unknown>> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const [entrada] = await calcularEntradasDoImpacto(db, { hoje: e.hoje, mes: e.mes, itens: [{ categoria: e.categoria, valor: e.valor }] })
  return entrada ? impactoParaOMuse(entrada) : categoriaDesconhecida()
}

// Nome que o Levia não conhece (provável erro de digitação): 404 com um detalhe fixo, sem dado de ninguém.
const categoriaDesconhecida = () => jsonDoMuse({ erro: 'categoria-desconhecida', detalhe: 'Use um nome de categoria de /api/muse/orcamentos ou /api/muse/gastos-por-categoria.' }, 404)
