// Veículos da Família no formato do Muse (docs/passagem-muse-saude-veiculos.md). Só regras puras: o que sai passa pela lista branca, peça por peça.
// Só apelido, tipo e ano identificam o veículo: placa, marca, modelo, valor de compra e ids ficam no Levia. Veículo arquivado não sai. Custos só agregados
// (mês e ano, e por km); nenhuma compra individual. A CNH e os veículos do espaço Meu não passam aqui (a chave só enxerga a casa Família).
import type { Consumo } from '@/lib/veiculos/consumo'
import type { DinheiroDoVeiculo } from '@/lib/veiculos/dinheiro'
import type { ManutencaoDaTela } from '@/lib/veiculos/manutencao-tela'
import type { Veiculo } from '@/lib/veiculos/tipos'
import type { VencimentosDaTela } from '@/lib/veiculos/vencimentos-tela'
import { aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

export type VeiculoParaOMuse = {
  veiculo: Veiculo
  km: { km: number; data: string } | null
  consumo: Consumo
  dinheiro: DinheiroDoVeiculo['resumo']
  manutencao: ManutencaoDaTela
  vencimentos: VencimentosDaTela
}

const centavos = (n: number) => Math.round(n * 100) / 100 + 0
const ouNulo = (n: number | null) => (n === null ? null : centavos(n))

export function veiculosParaOMuse(lista: readonly VeiculoParaOMuse[]): Record<string, unknown>[] {
  return lista
    .filter((e) => !e.veiculo.arquivado)
    .map((e) => ({
      ...aplicarListaBranca('veiculos', {
        apelido: e.veiculo.apelido,
        tipo: e.veiculo.tipo,
        ano: e.veiculo.ano,
        kmAtual: e.km?.km ?? null,
        kmAtualEm: e.km?.data ?? null,
        consumoMedio: ouNulo(e.consumo.medio),
        consumoUltimo: ouNulo(e.consumo.ultimo),
        consumoUnidade: e.veiculo.combustivel === 'eletrico' ? 'km/kWh' : 'km/l',
        pedemAtencao: e.manutencao.atencao + e.vencimentos.atencao,
        gastoMes: centavos(e.dinheiro.mes),
        gastoAno: centavos(e.dinheiro.ano),
        custoPorKmMes: ouNulo(e.dinheiro.porKmMes),
        custoPorKmAno: ouNulo(e.dinheiro.porKmAno),
      }),
      vencimentos: aplicarListaBrancaEmLista('veiculos-vencimentos', e.vencimentos.itens.map((v) => ({ nome: v.nome, venceEm: v.venceEm, estado: v.estado, texto: v.texto }))),
      manutencao: aplicarListaBrancaEmLista('veiculos-manutencao', e.manutencao.planos.map((p) => ({ item: p.nome, estado: p.estado, texto: p.texto, ultimaData: p.ultimaData, ultimoKm: p.ultimoKm }))),
    }))
}
