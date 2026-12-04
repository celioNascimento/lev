// Quantas coisas pedem atenção num veículo: vencimentos vencidos ou perto (e não pagos) + itens de manutenção atrasados ou perto.
import type { Abastecimento, Leitura } from './km'
import { kmAtual, registrosDeKm } from './km'
import type { ItemFeito, Plano } from './manutencao'
import { montarManutencao } from './manutencao-tela'
import type { TipoVeiculo } from './tipos'
import type { PagamentoDeConta, Vencimento, VencimentoAntigo } from './vencimentos'
import { montarVencimentos } from './vencimentos-tela'

export function atencaoDoVeiculo(e: { tipo: TipoVeiculo; leituras: readonly Leitura[]; abastecimentos: readonly Abastecimento[]; planos: readonly Plano[]; itens: readonly ItemFeito[]; vencimentos: readonly Vencimento[]; historico: readonly VencimentoAntigo[]; pagamentos: readonly PagamentoDeConta[]; hoje: string }): number {
  const servicosKm = [...new Map(e.itens.map((i) => [i.servicoId, { servicoId: i.servicoId, data: i.data, km: i.km }])).values()]
  const atual = kmAtual(registrosDeKm(e.leituras, e.abastecimentos, servicosKm))
  const manutencao = montarManutencao({ planos: e.planos, itens: e.itens, tipo: e.tipo, kmAtual: atual?.km ?? null, hoje: e.hoje, valorPorGasto: new Map() }).atencao
  const vencimentos = montarVencimentos({ vencimentos: e.vencimentos, historico: e.historico, pagamentos: e.pagamentos, hoje: e.hoje }).atencao
  return manutencao + vencimentos
}
