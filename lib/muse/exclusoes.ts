// O que NUNCA sai do Levia para o Muse, mesmo com a chave certa. Regras puras, aplicadas ANTES de montar a resposta.
// Na dúvida, o item fica de fora (falha fechada): papel desconhecido conta como menor.

import type { FonteAtencao, ItemAtencao } from '@/lib/home/atencao'
import type { FichaId } from '@/lib/home/fichas'

export type PapelDaPessoa = 'adulto' | 'filho' | 'quadro' | null | undefined

// Só o papel adulto é adulto. Filho, tablet e papel desconhecido são tratados como menor.
export const ehMenor = (papel: PapelDaPessoa): boolean => papel !== 'adulto'

// Módulos liberados no desenho: contas a pagar, mês e saldos, quadro e datas da família.
// Ficam de fora: pedidos dos filhos (dado de menor) e a CNH. Veículos da Família só saem pela rota própria /api/muse/veiculos (lib/muse/veiculos.ts), nunca pela atenção.
export const FONTES_DO_MUSE: readonly FonteAtencao[] = ['conta', 'fatura', 'agenda', 'lembrete', 'tarefa', 'aniversario']
// Fichas liberadas: saldos e fatura em aberto, e quanto falta pagar. Investimentos e projetos ficam de fora.
export const FICHAS_DO_MUSE: readonly FichaId[] = ['saldo', 'fatura', 'falta-pagar']

export const fonteLiberada = (fonte: string): fonte is FonteAtencao => (FONTES_DO_MUSE as readonly string[]).includes(fonte)
export const fichaLiberada = (ficha: string): ficha is FichaId => (FICHAS_DO_MUSE as readonly string[]).includes(ficha)

// Lançamento do banco: presente oculto, dos dois lados. `reservada` = outra pessoa escondeu de quem lê;
// `ocultaAte` = quem lê escondeu dos outros. Nenhum dos dois sai (nem como "Em processamento").
export const lancamentoLiberado = (l: { reservada?: boolean; ocultaAte?: string | null }): boolean => !l.reservada && !l.ocultaAte

// Tira os lançamentos com presente oculto de uma lista (antes de somar qualquer total, para o número do Muse nunca revelar o presente).
export const semPresenteOculto = <T extends { reservada?: boolean; ocultaAte?: string | null }>(lancamentos: readonly T[]): T[] => lancamentos.filter(lancamentoLiberado)

// O aniversário carrega o id da pessoa: `aniversario:<userId>:<dia>`. O de casamento (`aniversario:casamento:<dia>`) é dos adultos.
// Só entra o aniversário de quem é adulto agora; id fora do formato sai.
export function aniversarioLiberado(id: string, adultos: ReadonlySet<string>): boolean {
  const [fonte, quem] = id.split(':')
  if (fonte !== 'aniversario' || !quem) return false
  return quem === 'casamento' || adultos.has(quem)
}

// Compromisso ou tarefa: sai se for de menor (criada ou atribuída a quem não é adulto).
export const doAdulto = (userId: string | null | undefined, adultos: ReadonlySet<string>): boolean => !!userId && adultos.has(userId)

// Filtro final dos itens de atenção: só as fontes liberadas e, nos aniversários, só adultos.
export function filtrarAtencao(itens: readonly ItemAtencao[], adultos: ReadonlySet<string>): ItemAtencao[] {
  return itens.filter((i) => fonteLiberada(i.fonte) && (i.fonte !== 'aniversario' || aniversarioLiberado(i.id, adultos)))
}

export const filtrarFichas = <T extends { id: string }>(fichas: readonly T[]): T[] => fichas.filter((f) => fichaLiberada(f.id))
