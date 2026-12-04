// O que os blocos de módulos mostram na tela inicial (Lista de compras, Veículos): linhas de prévia no modelo de lista do Lev.
// Só regras puras: quem lê o banco entrega os dados prontos.

import type { SecaoLista } from '@/lib/lista-padrao'
import type { ItemCompra } from '@/lib/quadro/compras'
import { itemDeVeiculo } from '@/lib/veiculos/lista'
import type { Veiculo } from '@/lib/veiculos/tipos'

// Quantas linhas cada bloco de módulo mostra antes do "Ver tudo".
export const LIMITE_DO_MODULO = 5

export const ROTA_COMPRAS = '/quadro/compras'
export const ROTA_VEICULOS = '/veiculos'
export const ROTA_COFRE = '/cofre'

// Lista de compras: o que falta comprar, o mais antigo primeiro (como na própria lista). Sempre devolve o card: lista vazia diz isso e leva à tela.
export function secoesDeCompras(itens: readonly ItemCompra[], limite = LIMITE_DO_MODULO): SecaoLista[] {
  const abertos = itens.filter((i) => !i.comprado).sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))
  if (abertos.length === 0) return [{ titulo: 'Lista de compras', itens: [{ rotulo: 'Nada para comprar', descricao: 'Toque para abrir a lista e anotar o que falta.', href: ROTA_COMPRAS, icone: 'lista' }] }]
  const linhas = abertos.slice(0, limite).map((i) => ({
    rotulo: i.nome,
    descricao: [i.quantidade, i.loja].filter(Boolean).join(' · ') || undefined,
    href: ROTA_COMPRAS,
    icone: 'lista' as const,
  }))
  const resto = abertos.length - linhas.length
  if (resto > 0) linhas.push({ rotulo: `Ver a lista toda (mais ${resto})`, descricao: undefined, href: ROTA_COMPRAS, icone: 'lista' as const })
  return [{ titulo: `Lista de compras · ${abertos.length} ${abertos.length === 1 ? 'item' : 'itens'}`, itens: linhas }]
}

// Veículos ativos, com o aviso do que pede atenção (a mesma linha da lista de Veículos). Sem veículo ativo: nada (o bloco não aparece).
export function secoesDeVeiculos(veiculos: readonly { veiculo: Veiculo; atencao: number }[], limite = LIMITE_DO_MODULO): SecaoLista[] {
  const ativos = veiculos.filter((v) => !v.veiculo.arquivado)
  if (ativos.length === 0) return []
  // Quem pede atenção vem primeiro; depois a ordem de cadastro.
  const ordenados = [...ativos].sort((a, b) => Number(b.atencao > 0) - Number(a.atencao > 0))
  const linhas = ordenados.slice(0, limite).map((v) => itemDeVeiculo(v.veiculo, v.atencao))
  const resto = ordenados.length - linhas.length
  if (resto > 0) linhas.push({ rotulo: `Ver todos os veículos (mais ${resto})`, href: ROTA_VEICULOS, icone: 'veiculo' })
  return [{ titulo: 'Veículos', itens: linhas }]
}

// Cofre de senhas: só a CONTAGEM de itens guardados (o servidor só vê texto cifrado e, de propósito, a tela inicial também não mostra nada além do número).
// Sem número (leitura indisponível): só o atalho.
export function secoesDeCofre(total: number | null): SecaoLista[] {
  const descricao = total === null ? 'Toque para abrir o cofre.' : total === 0 ? 'Nenhum item guardado ainda.' : `${total} ${total === 1 ? 'item guardado' : 'itens guardados'}`
  return [{ titulo: null, itens: [{ rotulo: 'Cofre de senhas', descricao, href: ROTA_COFRE, icone: 'cofre' }] }]
}
