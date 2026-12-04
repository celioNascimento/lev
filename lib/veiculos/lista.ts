import type { ItemLista } from '../lista-padrao'
import { descricaoDoVeiculo, formatarPlaca, ROTULO_TIPO_VEICULO, type Veiculo } from './tipos'

// Uma linha da lista de veículos: apelido, "tipo · marca modelo · ano", a placa à direita e, se algo pede atenção, a etiqueta.
export function itemDeVeiculo(veiculo: Veiculo, atencao = 0): ItemLista {
  return {
    rotulo: veiculo.apelido,
    descricao: [ROTULO_TIPO_VEICULO[veiculo.tipo], descricaoDoVeiculo(veiculo)].filter(Boolean).join(' · '),
    href: `/veiculos/${veiculo.id}`,
    icone: 'veiculo',
    ...(veiculo.placa ? { valor: formatarPlaca(veiculo.placa) } : {}),
    ...(atencao > 0 ? { aviso: `${atencao} ${atencao === 1 ? 'pede atenção' : 'pedem atenção'}` } : {}),
  }
}
