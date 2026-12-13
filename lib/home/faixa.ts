// Quais fontes entram na faixa de urgência do topo da tela inicial. Cada pessoa liga e desliga as suas (a faixa em si continua fixa).
// Só regras puras. Fica em `perfis_pessoa.preferencias.homeFaixaFora` (a lista das fontes DESLIGADAS: fonte nova nasce ligada).
// Fonte desligada não some da tela: os itens dela, mesmo urgentes, caem no bloco "Próximos dias" (nada fica invisível).

import { separarUrgencia, type FonteAtencao, type ItemAtencao } from '@/lib/home/atencao'
import type { PapelQuadro } from '@/lib/quadro/compras'

export type FonteDaFaixa = { id: FonteAtencao; titulo: string; descricao: string; papeis: readonly PapelQuadro[] }

const TODOS: readonly PapelQuadro[] = ['adulto', 'filho', 'quadro']
const ADULTO: readonly PapelQuadro[] = ['adulto']

export const FONTES_DA_FAIXA: readonly FonteDaFaixa[] = [
  { id: 'conta', titulo: 'Contas a pagar', descricao: 'Contas atrasadas ou que vencem hoje.', papeis: ADULTO },
  { id: 'fatura', titulo: 'Fatura do cartão', descricao: 'Fatura fechada que ainda não foi confirmada.', papeis: ADULTO },
  { id: 'agenda', titulo: 'Agenda', descricao: 'Compromissos de hoje e convites sem resposta.', papeis: TODOS },
  { id: 'lembrete', titulo: 'Lembretes', descricao: 'Lembretes atrasados ou de hoje.', papeis: TODOS },
  { id: 'tarefa', titulo: 'Tarefas', descricao: 'Tarefas atrasadas ou de hoje, e as dos filhos para conferir.', papeis: TODOS },
  { id: 'pedido', titulo: 'Pedidos dos filhos', descricao: 'Pedidos que esperam a sua resposta.', papeis: ADULTO },
  { id: 'aniversario', titulo: 'Aniversários', descricao: 'Aniversários da família no dia e, para adultos, 7 dias antes (com o lembrete de presente).', papeis: TODOS },
  { id: 'muse', titulo: 'Pedidos do Muse', descricao: 'Compromissos que o Muse propôs criar ou excluir e esperam a sua confirmação.', papeis: ADULTO },
  { id: 'veiculo', titulo: 'Veículos e CNH', descricao: 'IPVA, licenciamento, seguro e CNH vencidos ou vencendo hoje.', papeis: ADULTO },
]

export const fontesDoPapel = (papel: PapelQuadro): FonteAtencao[] => FONTES_DA_FAIXA.filter((f) => f.papeis.includes(papel)).map((f) => f.id)

// Lê o que veio do banco (pode estar vazio, velho ou estragado): fica só o que existe e o papel vê, sem repetir, na ordem do catálogo.
export function resolverFontesFora(salvo: unknown, papel: PapelQuadro): FonteAtencao[] {
  if (!Array.isArray(salvo)) return []
  const dadas = new Set(salvo.filter((v): v is string => typeof v === 'string'))
  return fontesDoPapel(papel).filter((id) => dadas.has(id))
}

type Resultado = { ok: true; fora: FonteAtencao[] } | { ok: false; erro: string }

// Confere o que chegou do navegador antes de gravar: uma lista de fontes que existem e que o papel pode ter, sem repetir.
export function validarFontesFora(entrada: unknown, papel: PapelQuadro): Resultado {
  const permitidas = new Set<string>(fontesDoPapel(papel))
  if (!Array.isArray(entrada) || entrada.length > permitidas.size || new Set(entrada).size !== entrada.length || entrada.some((v) => typeof v !== 'string' || !permitidas.has(v))) {
    return { ok: false, erro: 'Não entendi a organização da faixa. Tente de novo.' }
  }
  return { ok: true, fora: resolverFontesFora(entrada, papel) }
}

export function alternarFonte(fora: readonly FonteAtencao[], id: FonteAtencao): FonteAtencao[] {
  return fora.includes(id) ? fora.filter((f) => f !== id) : [...fora, id]
}

// Separa os itens em "faixa" e "próximos dias". Os itens de fonte desligada nunca entram na faixa: vão para os próximos dias, atrasados ou não.
export function separarComFaixa(itens: readonly ItemAtencao[], hoje: string, fora: readonly FonteAtencao[]): { urgentes: ItemAtencao[]; proximos: ItemAtencao[] } {
  const desligada = new Set<FonteAtencao>(fora)
  const { urgentes, proximos } = separarUrgencia(itens.filter((i) => !desligada.has(i.fonte)), hoje)
  return { urgentes, proximos: [...proximos, ...itens.filter((i) => desligada.has(i.fonte))] }
}
