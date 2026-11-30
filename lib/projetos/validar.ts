import { mesValido } from '@/lib/financas/periodo'
import type { Resultado } from '@/lib/financas/validar'
import { ehStatus, ehTipo, type StatusProjeto, type TipoProjeto } from './tipos'

// Validação do que a pessoa digita nos projetos. Devolve o valor limpo ou uma mensagem em português.
// O valor em reais usa `validarValor` de lib/financas/validar.

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })
const limpar = (t: string) => t.replace(/\s+/g, ' ').trim()

export function validarNomeProjeto(nome: unknown): Resultado<string> {
  if (typeof nome !== 'string' || limpar(nome) === '') return falha('Escreva o nome do projeto.')
  const limpo = limpar(nome)
  if (limpo.length > 60) return falha('O nome do projeto pode ter até 60 letras.')
  return { ok: true, valor: limpo }
}

export function validarNomeItem(nome: unknown): Resultado<string> {
  if (typeof nome !== 'string' || limpar(nome) === '') return falha('Escreva o nome do item.')
  const limpo = limpar(nome)
  if (limpo.length > 60) return falha('O nome do item pode ter até 60 letras.')
  return { ok: true, valor: limpo }
}

export function validarTipoProjeto(tipo: unknown): Resultado<TipoProjeto> {
  return ehTipo(tipo) ? { ok: true, valor: tipo } : falha('Escolha o tipo do projeto.')
}

export function validarStatusProjeto(status: unknown): Resultado<StatusProjeto> {
  return ehStatus(status) ? { ok: true, valor: status } : falha('Escolha a situação do projeto.')
}

// Texto livre do projeto. Vazio significa "sem observação".
export function validarObservacaoProjeto(texto: unknown): Resultado<string | null> {
  if (texto === undefined || texto === null) return { ok: true, valor: null }
  if (typeof texto !== 'string') return falha('Escreva a observação em texto.')
  const limpo = texto.trim()
  if (limpo.length > 2000) return falha('A observação pode ter até 2000 letras.')
  return { ok: true, valor: limpo === '' ? null : limpo }
}

// Nota livre de um mês do plano. Vazia significa "sem nota" (a nota do mês é removida).
export function validarNotaMes(texto: unknown): Resultado<string | null> {
  if (texto === undefined || texto === null) return { ok: true, valor: null }
  if (typeof texto !== 'string') return falha('Escreva a nota em texto.')
  const limpo = texto.trim()
  if (limpo.length > 1000) return falha('A nota do mês pode ter até 1000 letras.')
  return { ok: true, valor: limpo === '' ? null : limpo }
}

export function validarMesPrevisto(mes: unknown): Resultado<string> {
  if (!mesValido(mes)) return falha('Escolha um mês válido.')
  const ano = Number(mes.slice(0, 4))
  if (ano < 2020 || ano > 2100) return falha('Escolha um mês entre 2020 e 2100.')
  return { ok: true, valor: mes }
}
