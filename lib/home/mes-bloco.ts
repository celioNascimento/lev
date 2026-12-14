// O bloco "Como está o mês" da tela inicial: o número grande (quanto sobrou), o que entrou e o que saiu, as 3 maiores categorias e o
// "sobrou" dos últimos 6 meses. Só regras puras, sem banco, sem rede, sem React. Usa as MESMAS contas da aba Mês:
//  - caixa (`resumoCaixa`): entrou, o que saiu da conta e a fatura. O cartão conta no mês em que a fatura vence/é paga;
//  - "onde o dinheiro foi" (`montarPainel`): as categorias, pela data da compra.
// A leitura do banco está em `services/home-mes.ts`.

import { resumoCaixa } from '@/lib/financas/caixa'
import { GRUPO_EM_PROCESSAMENTO } from '@/lib/financas/categorias'
import type { ConfigFatura } from '@/lib/financas/fatura'
import { montarPainel } from '@/lib/financas/painel'
import { deslocarMes } from '@/lib/financas/periodo'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'

export const MESES_NO_GRAFICO = 6
export const GRUPOS_NO_BLOCO = 3

export type GrupoDoBloco = { grupo: string; total: number; pct: number }
export type MesDoGrafico = { mes: string; sobrou: number }

export type BlocoDoMes = {
  mes: string
  entrou: number
  // O que saiu da conta mais a fatura do mês: é o que o "sobrou" desconta de "entrou".
  gastou: number
  sobrou: number
  // As maiores categorias do mês, da maior para a menor, e quantas ficaram de fora (o "Ver mais N grupos").
  grupos: GrupoDoBloco[]
  maisGrupos: number
  // O "sobrou" de cada mês, do mais antigo ao atual. Só a partir do primeiro mês com movimento; vazio quando há menos de 2 meses.
  meses: MesDoGrafico[]
}

const arredondar = (n: number) => Math.round(n * 100) / 100

type Pedido = { transacoes: TransacaoBruta[]; mes: string; hoje: string; config: ConfigFatura; faturaAberta: number | null; regras: RegraUsuario[] }

// Devolve null quando o mês não tem nenhum movimento (o bloco então não aparece, como as outras fichas sem dado).
export function montarBlocoDoMes({ transacoes, mes, hoje, config, faturaAberta, regras }: Pedido): BlocoDoMes | null {
  const caixa = resumoCaixa(transacoes, mes, hoje, config, faturaAberta, regras)
  const gastou = arredondar(caixa.saiu + caixa.fatura)

  const todos = montarPainel(transacoes, mes, regras)
    .linhas.filter((l) => l.total > 0 && l.grupo !== GRUPO_EM_PROCESSAMENTO)
    .sort((a, b) => b.total - a.total)
  const soma = todos.reduce((s, l) => s + l.total, 0)
  const grupos = todos.slice(0, GRUPOS_NO_BLOCO).map((l) => ({ grupo: l.grupo, total: l.total, pct: soma > 0 ? Math.round((l.total / soma) * 100) : 0 }))

  if (caixa.entrou === 0 && gastou === 0 && grupos.length === 0) return null

  // Só o mês atual conhece a fatura em aberto; nos meses passados vale o que foi pago.
  const meses: MesDoGrafico[] = []
  for (let i = MESES_NO_GRAFICO - 1; i >= 0; i--) {
    const m = deslocarMes(mes, -i)
    const c = m === mes ? caixa : resumoCaixa(transacoes, m, hoje, config, null, regras)
    const temMovimento = c.entrou > 0 || c.saiu > 0 || c.fatura > 0
    if (meses.length === 0 && !temMovimento) continue
    meses.push({ mes: m, sobrou: c.sobrou })
  }

  return { mes, entrou: caixa.entrou, gastou, sobrou: caixa.sobrou, grupos, maisGrupos: Math.max(0, todos.length - grupos.length), meses: meses.length >= 2 ? meses : [] }
}
