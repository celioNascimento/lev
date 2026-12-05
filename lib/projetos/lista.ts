import { formatarReais } from '../financas/formatar'
import type { ItemLista } from '../lista-padrao'
import { ROTULO_STATUS, ROTULO_TIPO, type Projeto } from './tipos'

// Uma linha da lista de projetos, no modelo de lista do Levia: nome, "tipo · situação · itens" e o previsto à direita.
export function itemDeProjeto(projeto: Projeto, previsto: number, itens: number): ItemLista {
  return {
    rotulo: projeto.nome,
    descricao: `${ROTULO_TIPO[projeto.tipo]} · ${ROTULO_STATUS[projeto.status]} · ${itens === 1 ? '1 item' : `${itens} itens`}`,
    href: `/projetos/${projeto.id}`,
    icone: 'projetos',
    valor: formatarReais(previsto),
  }
}
