// As fichas do resumo da tela inicial (os quadradinhos com um valor): quais existem e como cada uma vira texto.
// Só regras puras, sem banco, sem rede, sem React. A tela inicial desenha com `components/ResumoHome.tsx`; o widget usa `lib/widget/fichas.ts`.

import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'

export const FICHAS = ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'] as const
export type FichaId = (typeof FICHAS)[number]

export const ehFicha = (id: string): id is FichaId => (FICHAS as readonly string[]).includes(id)

export type DadosDasFichas = {
  saldoContas: number | null
  // Fatura em aberto; nulo = sem cartão.
  fatura: number | null
  investimentos: number | null
  projetos: ResumoProjetosHome | null
  // Contas a pagar cadastradas: quanto falta pagar (neste mês e o que ficou atrasado) e quantas estão atrasadas. Sem conta cadastrada: nulo.
  contasAPagar?: { falta: number; atrasadas: number } | null
}
