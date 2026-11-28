import { validarApelido, validarGrupo, validarNota, validarValor, type Resultado } from './validar'

// Contas e lançamentos manuais (ex.: gastos em dinheiro). Só regras puras: validar o que a pessoa digitou
// e converter para o jeito que as movimentações do banco são guardadas.

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })

export type TipoLancamento = 'gasto' | 'entrada'

export function validarNomeConta(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string') return falha('Escreva o nome da conta.')
  const limpo = texto.replace(/\s+/g, ' ').trim()
  if (limpo.length < 2) return falha('O nome da conta precisa ter pelo menos 2 letras.')
  if (limpo.length > 30) return falha('O nome da conta pode ter até 30 letras.')
  return { ok: true, valor: limpo }
}

// Saldo inicial pode ser zero (ou vazio) e pode ser negativo; por isso não usa validarValor.
export function validarSaldoInicial(entrada: unknown): Resultado<number> {
  if (entrada === undefined || entrada === null || (typeof entrada === 'string' && entrada.trim() === '')) return { ok: true, valor: 0 }
  let n: number
  if (typeof entrada === 'number') n = entrada
  else if (typeof entrada === 'string') n = Number(entrada.trim().replace(/R\$\s?/i, '').replace(/\./g, '').replace(',', '.'))
  else return falha('Informe o saldo em reais.')
  if (!Number.isFinite(n)) return falha('Informe o saldo em reais.')
  if (Math.abs(n) > 10_000_000) return falha('Esse valor parece alto demais. Confira e tente de novo.')
  return { ok: true, valor: Math.round(n * 100) / 100 }
}

export function validarTipoLancamento(t: unknown): Resultado<TipoLancamento> {
  return t === 'gasto' || t === 'entrada' ? { ok: true, valor: t } : falha('Escolha se é gasto ou entrada.')
}

// Data AAAA-MM-DD que existe de verdade, não no futuro (hoje em São Paulo) e não de antes de 2000.
export function validarDataLancamento(data: unknown, hoje: string): Resultado<string> {
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return falha('Escolha uma data válida.')
  const d = new Date(`${data}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data) return falha('Escolha uma data válida.')
  if (data < '2000-01-01') return falha('Escolha uma data a partir de 2000.')
  if (data > hoje) return falha('A data não pode ser no futuro.')
  return { ok: true, valor: data }
}

export function validarDescricaoLancamento(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string') return falha('Escreva uma descrição.')
  const limpo = texto.replace(/\s+/g, ' ').trim()
  if (limpo.length < 2) return falha('A descrição precisa ter pelo menos 2 letras.')
  if (limpo.length > 80) return falha('A descrição pode ter até 80 letras.')
  return { ok: true, valor: limpo }
}

// Meio-dia em São Paulo (sem horário de verão desde 2019): a data nunca "vira" de dia por causa do fuso.
export const dataParaISO = (dia: string): string => `${dia}T12:00:00-03:00`

// Como a movimentação é guardada. Conta corrente: saída negativa. Cartão: compra positiva e estorno negativo.
export function valorGravado(contaTipo: 'BANK' | 'CREDIT', tipo: TipoLancamento, valor: number): { valor: number; tipo: 'DEBIT' | 'CREDIT' } {
  const saiDinheiro = tipo === 'gasto'
  const sinal = contaTipo === 'BANK' ? (saiDinheiro ? -1 : 1) : saiDinheiro ? 1 : -1
  return { valor: sinal * valor, tipo: saiDinheiro ? 'DEBIT' : 'CREDIT' }
}

// Saldo atual de uma conta manual: saldo inicial + o que entrou - o que saiu (valores já no sinal de conta corrente).
export function saldoManual(saldoInicial: number, valores: number[]): number {
  return Math.round((saldoInicial + valores.reduce((s, v) => s + v, 0)) * 100) / 100
}

export { validarApelido, validarGrupo, validarNota, validarValor }
