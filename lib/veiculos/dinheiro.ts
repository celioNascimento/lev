// Monta, para a tela do veículo, tudo o que vem do dinheiro: custos, "Para completar" e as compras livres do formulário. Função pura.
import type { ConfigFatura } from '@/lib/financas/fatura'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { custoDoAno, custoDoMes, custoPorTipoNoAno, desdeACompra, gastosDoVeiculo, paraCompletar } from './custo'
import { comprasLivres, type CompraLivre, type TipoGasto } from './gastos'
import { custoPorKm, kmRodadosNoPeriodo, registrosDeKm, type Abastecimento, type KmDeServico, type Leitura } from './km'
import type { Veiculo } from './tipos'

export type DinheiroDoVeiculo = {
  resumo: {
    mes: number
    ano: number
    porKmMes: number | null
    porKmAno: number | null
    porTipo: { tipo: TipoGasto; valor: number }[]
    gastosDesdeCompra: number
    valorCompra: number | null
    totalDesdeCompra: number | null
  }
  compras: { id: string; descricao: string; data: string; valor: number; tipo: TipoGasto; foraDaMedia: boolean; parcelada: boolean; gastoId: string }[]
  paraCompletar: { gastoId: string; descricao: string; data: string; valor: number }[]
  comprasLivres: CompraLivre[]
}

export function montarDinheiroDoVeiculo(e: { veiculo: Veiculo; transacoes: readonly TransacaoBruta[]; leituras: readonly Leitura[]; abastecimentos: readonly Abastecimento[]; servicosKm?: readonly KmDeServico[]; regras: RegraUsuario[]; caixa?: ConfigFatura; hoje: string }): DinheiroDoVeiculo {
  const mes = e.hoje.slice(0, 7)
  const ano = e.hoje.slice(0, 4)
  const { compras } = gastosDoVeiculo(e.transacoes, e.veiculo.id, e.regras, e.caixa)
  const registros = registrosDeKm([...e.leituras], [...e.abastecimentos], e.servicosKm ?? [])
  const gastoMes = custoDoMes(compras, mes)
  const gastoAno = custoDoAno(compras, ano)
  const desde = desdeACompra(compras, e.veiculo.valorCompra, e.veiculo.dataCompra)
  const ligados = new Set(e.abastecimentos.flatMap((a) => (a.gastoId ? [a.gastoId] : [])))
  return {
    resumo: {
      mes: gastoMes,
      ano: gastoAno,
      porKmMes: custoPorKm(gastoMes, kmRodadosNoPeriodo(registros, `${mes}-01`, `${mes}-31`)),
      porKmAno: custoPorKm(gastoAno, kmRodadosNoPeriodo(registros, `${ano}-01-01`, `${ano}-12-31`)),
      porTipo: custoPorTipoNoAno(compras, ano),
      gastosDesdeCompra: desde.gastos,
      valorCompra: desde.valorCompra,
      totalDesdeCompra: desde.total,
    },
    compras: compras.slice(0, 15).map((c) => ({ id: c.id, descricao: c.descricao, data: c.data, valor: c.valor, tipo: c.tipo, foraDaMedia: c.foraDaMedia, parcelada: c.parcelada, gastoId: c.gastoId })),
    paraCompletar: paraCompletar(compras, ligados).map((c) => ({ gastoId: c.gastoId, descricao: c.descricao, data: c.data, valor: c.valor })),
    comprasLivres: comprasLivres(e.transacoes.filter((t) => t.data >= `${e.hoje.slice(0, 4)}-01-01`), e.regras),
  }
}
