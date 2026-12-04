// Prepara a manutenção para a tela do veículo: tudo já calculado e serializável (nada de função, para cruzar para componentes cliente).
import { agruparServicos, contarAtencao, planosComStatus, sugestoesDoTipo, textoDoStatus, type DadosPlano, type EstadoPlano, type ItemFeito, type Plano } from './manutencao'
import type { TipoVeiculo } from './tipos'

export type PlanoVisto = {
  id: string
  nome: string
  aCadaKm: number | null
  aCadaMeses: number | null
  estado: EstadoPlano
  texto: string
  ultimaData: string | null
  ultimoKm: number | null
}

export type ServicoVisto = {
  servicoId: string
  data: string
  km: number
  itens: string[]
  // Valor pago em reais, se o serviço está ligado a um gasto. Nulo = não informado.
  valor: number | null
}

export type ManutencaoDaTela = {
  planos: PlanoVisto[]
  servicos: ServicoVisto[]
  // Sugestões do tipo do veículo que ainda não viraram item (por nome).
  sugestoes: DadosPlano[]
  // Quantos itens estão atrasados ou perto: o número do aviso.
  atencao: number
}

const chave = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function montarManutencao(e: { planos: readonly Plano[]; itens: readonly ItemFeito[]; tipo: TipoVeiculo; kmAtual: number | null; hoje: string; valorPorGasto: ReadonlyMap<string, number> }): ManutencaoDaTela {
  const lista = planosComStatus(e.planos, e.itens, e.kmAtual, e.hoje, e.tipo)
  const usados = new Set(e.planos.map((p) => chave(p.nome)))
  return {
    planos: lista.map(({ plano, ultimo, status }) => ({ id: plano.id, nome: plano.nome, aCadaKm: plano.aCadaKm, aCadaMeses: plano.aCadaMeses, estado: status.estado, texto: textoDoStatus(status), ultimaData: ultimo?.data ?? null, ultimoKm: ultimo?.km ?? null })),
    servicos: agruparServicos(e.itens).map((s) => ({ servicoId: s.servicoId, data: s.data, km: s.km, itens: s.itens.map((i) => i.descricao), valor: s.gastoId ? (e.valorPorGasto.get(s.gastoId) ?? null) : null })),
    sugestoes: sugestoesDoTipo(e.tipo).filter((s) => !usados.has(chave(s.nome))).map((s) => ({ ...s })),
    atencao: contarAtencao(lista),
  }
}
