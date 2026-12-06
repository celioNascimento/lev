// Os blocos em formato de cartão (projetos ativos, lista de compras, veículos, cofre, próximo compromisso) no formato do widget.
// Só regras puras. As linhas vêm prontas do modelo de lista do Levia (lib/lista-padrao.ts), as mesmas da tela inicial.

import { formatarReais } from '@/lib/financas/formatar'
import { defDoBloco } from '@/lib/home/blocos'
import type { SecaoLista } from '@/lib/lista-padrao'
import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'
import type { CartaoId } from './escolha'
import { textoSemValores } from './payload'

export type LinhaDoWidget = {
  rotulo: string
  descricao: string | null
  // À direita (ex.: a placa do veículo).
  valor: string | null
  // Etiqueta de atenção ("2 pedem atenção").
  aviso: string | null
  // Caminho dentro do app; nulo = linha só informativa.
  href: string | null
}

export type CartaoDoWidget = { id: CartaoId; titulo: string; linhas: LinhaDoWidget[] }

// Quantos projetos o cartão mostra (o resto fica no app).
export const LIMITE_DE_PROJETOS = 5

const limpa = (texto: string | null | undefined, esconder: boolean): string | null => (texto ? (esconder ? textoSemValores(texto) : texto) : null)

// Converte as seções da tela inicial no cartão do widget. Sem linha nenhuma (ex.: sem veículo ativo): nulo, e o cartão não aparece.
export function cartaoDeSecoes(id: CartaoId, secoes: readonly SecaoLista[] | null, esconderValores: boolean): CartaoDoWidget | null {
  const secao = secoes?.[0]
  if (!secao || secao.itens.length === 0) return null
  return {
    id,
    titulo: limpa(secao.titulo ?? defDoBloco(id)?.titulo ?? '', esconderValores) ?? '',
    linhas: secao.itens.map((i) => ({
      rotulo: limpa(i.rotulo, esconderValores) ?? '',
      descricao: limpa([i.descricao, i.quando].filter(Boolean).join(' · '), esconderValores),
      valor: limpa(i.valor, esconderValores),
      aviso: limpa(i.aviso, esconderValores),
      href: i.href,
    })),
  }
}

// Os projetos ativos, com o que falta (ou o quanto passou) e o gasto. Sem projeto ativo: nulo.
export function cartaoDeProjetos(resumo: ResumoProjetosHome | null, esconderValores: boolean): CartaoDoWidget | null {
  if (resumo === null || resumo.projetos.length === 0) return null
  const linhas = resumo.projetos.slice(0, LIMITE_DE_PROJETOS).map((p) => {
    const situacao = p.falta < 0 ? `Passou ${formatarReais(-p.falta)}` : `Falta ${formatarReais(p.falta)}`
    const gasto = p.previsto > 0 ? `Gasto ${formatarReais(p.gasto)} de ${formatarReais(p.previsto)}` : 'Sem orçamento previsto ainda'
    return { rotulo: p.nome, descricao: limpa(`${situacao} · ${gasto}`, esconderValores), valor: null, aviso: null, href: `/projetos/${p.id}` }
  })
  const resto = resumo.projetos.length - linhas.length
  if (resto > 0) linhas.push({ rotulo: `Ver todos os projetos (mais ${resto})`, descricao: null, valor: null, aviso: null, href: '/projetos' })
  return { id: 'projetos-ativos', titulo: 'Projetos ativos', linhas }
}
