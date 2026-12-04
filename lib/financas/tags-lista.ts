import type { ItemLista } from '../lista-padrao'
import { formatarDia, formatarReais } from './formatar'
import type { Tag } from './tags'

// Uma linha da lista de tags: nome, "N compras · período · fora da média" e o total à direita.
export function itemDeTag(tag: Tag, total: number, quantidade: number): ItemLista {
  return {
    rotulo: tag.nome,
    descricao: `${quantidade} ${quantidade === 1 ? 'compra' : 'compras'}${tag.inicio && tag.fim ? ` · ${formatarDia(tag.inicio)} a ${formatarDia(tag.fim)}` : ''}${tag.foraDaMedia ? ' · fora da média' : ''}`,
    href: `/contas/tags/${tag.id}`,
    icone: 'tag',
    valor: formatarReais(total),
  }
}
