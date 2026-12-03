import type { TransacaoBruta, TipoConta } from './tipos'

// Lançamento que outra pessoa da casa escondeu de quem lê (presente oculto). O banco só entrega valor, data, tipo, conta, moeda e
// parcela (função `lancamentos_reservados`): sem nome nem categoria. No lugar do nome vai um texto neutro, para a linha não chamar atenção.

export type LinhaReservada = {
  id: string
  conta_id: string
  valor: number | string
  tipo: 'DEBIT' | 'CREDIT'
  data: string
  parcela_atual: number | null
  parcela_total: number | null
  moeda: string | null
  fatura_mes_previsto: string | null
  manual: boolean | null
}

const TEXTOS_NEUTROS = [
  'Sincronizando…',
  'Processando',
  'Aguardando o banco',
  'Carregando',
  'Conferindo com o banco',
  'Atualizando',
  'Em análise',
  'Sincronização em andamento',
] as const

// Cada lançamento tem sempre o mesmo texto (calculado do id), para não trocar a cada abertura da tela; lançamentos diferentes variam.
export function textoNeutro(id: string): string {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return TEXTOS_NEUTROS[(h >>> 0) % TEXTOS_NEUTROS.length]
}

export function transacaoReservada(l: LinhaReservada, contaTipo: TipoConta): TransacaoBruta {
  return {
    id: l.id,
    descricao: textoNeutro(l.id),
    valor: Number(l.valor),
    tipo: l.tipo,
    data: l.data,
    categoria: null,
    contaTipo,
    parcela: l.parcela_atual && l.parcela_total ? { atual: l.parcela_atual, total: l.parcela_total } : null,
    faturaMes: l.fatura_mes_previsto ?? null,
    manual: Boolean(l.manual),
    moeda: l.moeda && l.moeda !== 'BRL' ? l.moeda : undefined,
    contaId: l.conta_id,
    reservada: true,
  }
}
