// As datas do casal e dos adultos da família no formato do Muse (docs/passagem-datas-da-familia.md). Só regras puras.
// Só adultos: filho e tablet nunca entram. Sem o ano (nem a idade). Quem lê nunca recebe o próprio aniversário.
// O Presente oculto não é lido aqui: o lembrete de presente é só uma dica de "pense no presente" calculada pela data.
import { diasAte, proximaOcorrencia, type DataDaFamilia } from '@/lib/familia/datas'
import { aplicarListaBrancaEmLista } from './lista-branca'

// Quantos dias antes do aniversário de outro adulto o Muse já pode lembrar do presente.
export const ANTECEDENCIA_DO_PRESENTE_NO_MUSE = 30

export type AdultoComData = { userId: string; nome: string | null; data: DataDaFamilia | null }

export function datasParaOMuse(e: { adultos: readonly AdultoComData[]; casamento: DataDaFamilia | null; userId: string; hoje: string }): Record<string, unknown>[] {
  const itens: { tipo: 'aniversario' | 'casamento'; titulo: string; dia: string; faltam: number }[] = []
  for (const a of e.adultos) {
    if (a.userId === e.userId || !a.data) continue
    itens.push({ tipo: 'aniversario', titulo: `Aniversário de ${a.nome?.trim() || 'um adulto da família'}`, dia: proximaOcorrencia(a.data, e.hoje), faltam: diasAte(a.data, e.hoje) })
  }
  if (e.casamento) itens.push({ tipo: 'casamento', titulo: 'Aniversário de casamento', dia: proximaOcorrencia(e.casamento, e.hoje), faltam: diasAte(e.casamento, e.hoje) })
  itens.sort((a, b) => a.faltam - b.faltam || a.titulo.localeCompare(b.titulo, 'pt-BR'))
  return aplicarListaBrancaEmLista(
    'datas',
    itens.map((i, n) => ({ id: `${i.tipo}:${i.dia}:${n}`, tipo: i.tipo, titulo: i.titulo, dia: i.dia, faltam: i.faltam, lembrarPresente: i.tipo === 'aniversario' && i.faltam <= ANTECEDENCIA_DO_PRESENTE_NO_MUSE })),
  )
}
