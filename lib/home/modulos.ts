// O que os blocos de módulos mostram na tela inicial (Lista de compras, Veículos): linhas de prévia no modelo de lista do Levia.
// Só regras puras: quem lê o banco entrega os dados prontos.

import { rotuloDoDiaAtencao } from '@/lib/home/atencao'
import type { SecaoLista } from '@/lib/lista-padrao'
import type { Ocorrencia } from '@/lib/quadro/agenda'
import type { ItemCompra } from '@/lib/quadro/compras'
import { itemDeVeiculo } from '@/lib/veiculos/lista'
import type { Veiculo } from '@/lib/veiculos/tipos'

// Quantas linhas cada bloco de módulo mostra antes do "Ver tudo".
export const LIMITE_DO_MODULO = 5

export const ROTA_COMPRAS = '/quadro/compras'
export const ROTA_VEICULOS = '/veiculos'
export const ROTA_COFRE = '/cofre'
export const ROTA_AGENDA = '/quadro'

// Hora de agora ("HH:MM") no fuso de São Paulo, para o compromisso de hoje que já passou não aparecer como "próximo".
export const horaDeAgora = (agora: Date = new Date()): string => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(agora)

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

// Próximo compromisso da agenda da família: o primeiro que ainda não terminou (hoje só entra se não passou da hora), com "Ver a agenda (mais N)" se houver outros.
// `agora` é a hora de hoje ("HH:MM", fuso de São Paulo). Sem hora de início, o compromisso vale o dia todo. Sempre devolve o card: vazio diz isso e leva à agenda.
export function secoesDoProximoCompromisso(ocorrencias: readonly Ocorrencia[], hoje: string, agora: string): SecaoLista[] {
  const proximos = ocorrencias
    .filter(({ dia, compromisso: c }) => dia > hoje || (dia === hoje && (c.horaInicio === null || (c.horaFim ?? c.horaInicio) >= agora)))
    .sort((a, b) => a.dia.localeCompare(b.dia) || (a.compromisso.horaInicio ?? '').localeCompare(b.compromisso.horaInicio ?? '') || a.compromisso.titulo.localeCompare(b.compromisso.titulo))
  const primeiro = proximos[0]
  if (!primeiro) return [{ titulo: 'Próximo compromisso', itens: [{ rotulo: 'Nenhum compromisso', descricao: 'Nos próximos 7 dias. Toque para abrir a agenda.', href: ROTA_AGENDA, icone: 'quadro' }] }]
  const { dia, compromisso: c } = primeiro
  const quando = rotuloDoDiaAtencao(dia, c.horaInicio, hoje)
  const itens = [{ rotulo: c.titulo, descricao: [quando, c.local].filter(Boolean).join(' · '), href: ROTA_AGENDA, icone: 'quadro' as const }]
  const resto = proximos.length - 1
  if (resto > 0) itens.push({ rotulo: `Ver a agenda (mais ${resto})`, descricao: '', href: ROTA_AGENDA, icone: 'quadro' as const })
  return [{ titulo: 'Próximo compromisso', itens }]
}
