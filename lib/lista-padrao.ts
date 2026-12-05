// O modelo de lista do Levia (o das Configurações): cards com um rótulo de seção e linhas com ícone, título,
// descrição, valor ou aviso à direita e a seta. Só tipos, sem React: as telas montam os dados e
// `components/ListaDeCards.tsx` desenha.

import type { IconeConfig } from './configuracoes'
import type { IconeMenu } from './menu-lev'

// Ícones que só a lista usa (o resto vem dos nomes de Configurações e dos menus).
export type IconeExtra = 'tema' | 'sair' | 'saude'

export type IconeLista = IconeConfig | IconeMenu | IconeExtra

export type TomLista = 'bom' | 'ruim' | 'atencao'

export type ItemLista = {
  rotulo: string
  // Uma linha explicando o que a tela faz. Nos menus que sobem de baixo pode faltar, para ficar compacto.
  descricao?: string
  // Nulo = ainda não existe (a linha aparece apagada, com a `nota`).
  href: string | null
  icone: IconeLista
  nota?: string
  // À direita, antes da seta: um valor ("R$ 3.402,86", "2 em alerta") e/ou um ponto de aviso.
  valor?: string
  // O "quando" ("Sex 11/12 08:00", "Atrasado 2 dias"): vai na linha de baixo, depois da descrição ("Compromisso · Sex 11/12 08:00"),
  // em vez de ocupar uma coluna à direita e espremer o título. Usa o `tom` para a cor. Para valores curtos ("R$ 3.402,86") continua o `valor`.
  quando?: string
  tom?: TomLista
  ponto?: boolean
  // Uma etiqueta âmbar logo abaixo da descrição, para o que pede atenção em palavras (ex.: "2 pedem atenção").
  aviso?: string
}

export type SecaoLista = { titulo: string | null; itens: ItemLista[] }

export type VarianteLista = 'cartao' | 'folha'
