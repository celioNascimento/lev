// Quais blocos o widget mostra e em que ordem. Só regras puras.
// Os blocos são os mesmos da tela inicial (lib/home/blocos.ts): sem pedido, vale o padrão do catálogo (os que vêm ligados);
// com pedido (?blocos=...), vale a lista dada, sem repetir e só com o que existe e o papel pode ver.
// A faixa de urgência não é um bloco: sempre vai no widget, como na tela inicial.

import { CATALOGO } from '@/lib/home/blocos'
import { ehFicha, type FichaId } from '@/lib/home/fichas'
import type { PapelQuadro } from '@/lib/quadro/compras'

// Blocos que só existem no widget (não são da tela inicial: o "Como está o mês" é da aba Mês). Ficam depois dos do catálogo da home.
// Vêm desligados e só o adulto vê dinheiro; filho e tablet nunca recebem.
export const BLOCOS_SO_DO_WIDGET: readonly { id: string; titulo: string; padraoLigado: boolean; papeis: readonly PapelQuadro[] }[] = [
  { id: 'como-esta-o-mes', titulo: 'Como está o mês', padraoLigado: false, papeis: ['adulto'] },
]

// Os blocos em formato de cartão que o widget sabe desenhar.
export const CARTOES = ['projetos-ativos', 'lista-de-compras', 'veiculos', 'cofre', 'proximo-compromisso', 'como-esta-o-mes'] as const
export type CartaoId = (typeof CARTOES)[number]
export const ehCartao = (id: string): id is CartaoId => (CARTOES as readonly string[]).includes(id)

export type EscolhaDoWidget = {
  // As fichas do resumo (saldo, fatura...), na ordem.
  fichas: FichaId[]
  // Os cartões (projetos, compras, veículos...), na ordem.
  cartoes: CartaoId[]
  // O bloco "Próximos dias" está ligado? (A faixa de urgência vai sempre.)
  proximosDias: boolean
}

export function escolherBlocos(pedidos: readonly string[] | null, papel: PapelQuadro): EscolhaDoWidget {
  const doPapel = CATALOGO.filter((b) => b.papeis.includes(papel))
  const extras = BLOCOS_SO_DO_WIDGET.filter((b) => b.papeis.includes(papel))
  const padrao: string[] = [...doPapel, ...extras].filter((b) => b.padraoLigado).map((b) => b.id)
  const permitidos = new Set<string>([...doPapel, ...extras].map((b) => b.id))
  const validos = pedidos === null ? [] : [...new Set(pedidos)].filter((id) => permitidos.has(id))
  const ids = (pedidos === null || validos.length === 0 ? padrao : validos) as string[]
  return { fichas: ids.filter(ehFicha), cartoes: ids.filter(ehCartao), proximosDias: ids.includes('proximos-dias') }
}

// O que a pessoa pode escolher para o widget (a tela "Personalizar" do app Android monta a lista com isto).
// Sai do mesmo catálogo e do mesmo papel que `escolherBlocos`, então o que é oferecido é exatamente o que é aceito.
export type BlocoDisponivel = { id: string; rotulo: string; padrao: boolean }

export function blocosDisponiveis(papel: PapelQuadro): BlocoDisponivel[] {
  return [...CATALOGO, ...BLOCOS_SO_DO_WIDGET].filter((b) => b.papeis.includes(papel)).map((b) => ({ id: b.id, rotulo: b.titulo, padrao: b.padraoLigado }))
}
