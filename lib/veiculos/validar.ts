import type { Resultado } from '@/lib/financas/validar'
import { validarDataOpcional, validarValor } from '@/lib/financas/validar'
import { ehCombustivel, ehTipoVeiculo, type Combustivel, type TipoVeiculo } from './tipos'

// Validação do que a pessoa digita nos veículos. Devolve o valor limpo ou uma mensagem em português.

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })
const limpar = (t: string) => t.replace(/\s+/g, ' ').trim()
const vazio = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')

export function validarApelidoVeiculo(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string' || limpar(texto) === '') return falha('Dê um apelido ao veículo (ex.: Carro da família).')
  const limpo = limpar(texto)
  if (limpo.length > 40) return falha('O apelido pode ter até 40 letras.')
  return { ok: true, valor: limpo }
}

export function validarTipoVeiculo(tipo: unknown): Resultado<TipoVeiculo> {
  return ehTipoVeiculo(tipo) ? { ok: true, valor: tipo } : falha('Escolha se é carro ou moto.')
}

function textoOpcional(entrada: unknown, nome: string, max: number): Resultado<string | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  if (typeof entrada !== 'string') return falha(`Escreva ${nome} em texto.`)
  const limpo = limpar(entrada)
  if (limpo.length > max) return falha(`${nome[0].toUpperCase()}${nome.slice(1)} pode ter até ${max} letras.`)
  return { ok: true, valor: limpo }
}

export const validarMarca = (entrada: unknown) => textoOpcional(entrada, 'a marca', 40)
export const validarModelo = (entrada: unknown) => textoOpcional(entrada, 'o modelo', 60)

export function validarAno(entrada: unknown): Resultado<number | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  const n = typeof entrada === 'number' ? entrada : Number(String(entrada).trim())
  if (!Number.isInteger(n) || n < 1950 || n > 2100) return falha('Informe o ano com 4 números, entre 1950 e 2100.')
  return { ok: true, valor: n }
}

// Aceita ABC-1234, abc1d23 etc. Guarda sem traço e em maiúsculas. Vazia = sem placa.
export function validarPlaca(entrada: unknown): Resultado<string | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  if (typeof entrada !== 'string') return falha('Escreva a placa em texto.')
  const placa = entrada.replace(/[\s-]/g, '').toUpperCase()
  // Modelo antigo (ABC1234) ou Mercosul (ABC1D23).
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa)) return falha('A placa deve ter 3 letras e 4 números (ABC-1234) ou o formato Mercosul (ABC1D23).')
  return { ok: true, valor: placa }
}

export function validarCombustivel(entrada: unknown): Resultado<Combustivel | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  return ehCombustivel(entrada) ? { ok: true, valor: entrada } : falha('Escolha o combustível da lista.')
}

// Valor pago pelo veículo. Vazio = não informado.
export function validarValorCompra(entrada: unknown): Resultado<number | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  return validarValor(entrada)
}

export const validarDataCompra = (entrada: unknown) => validarDataOpcional(entrada, 'a data de compra')

// ---- Km e abastecimento (PR 2) ----

// Km do painel (odômetro): inteiro, aceita "45.320" (ponto de milhar). Obrigatório.
export function validarKm(entrada: unknown): Resultado<number> {
  const n = typeof entrada === 'number' ? entrada : typeof entrada === 'string' && entrada.trim() !== '' ? Number(entrada.trim().replace(/\./g, '').replace(/\s*km$/i, '')) : NaN
  if (!Number.isInteger(n) || n < 0) return falha('Informe o km do painel, só números inteiros (ex.: 45.320).')
  if (n > 2_000_000) return falha('Esse km parece alto demais. Confira o painel e tente de novo.')
  return { ok: true, valor: n }
}

// Litros (ou kWh no elétrico) do abastecimento: maior que zero, até 1.000, no formato brasileiro ("38,5").
export function validarQuantidade(entrada: unknown, unidade: 'L' | 'kWh'): Resultado<number> {
  const nome = unidade === 'kWh' ? 'os kWh' : 'os litros'
  let n: number
  if (typeof entrada === 'number') n = entrada
  else if (typeof entrada === 'string' && entrada.trim() !== '') n = Number(entrada.trim().replace(/\./g, '').replace(',', '.'))
  else return falha(`Informe ${nome} do abastecimento.`)
  if (!Number.isFinite(n) || n <= 0) return falha(`Informe ${nome} do abastecimento, maior que zero.`)
  if (n > 1000) return falha(`Esse valor parece alto demais para ${nome}. Confira e tente de novo.`)
  return { ok: true, valor: Math.round(n * 100) / 100 }
}

// Data do registro: obrigatória, existente, de 1950 até hoje (não vale data futura).
export function validarDataRegistro(entrada: unknown, hoje: string): Resultado<string> {
  const r = validarDataOpcional(entrada, 'o registro')
  if (!r.ok) return r
  if (r.valor === null) return falha('Escolha a data do registro.')
  if (r.valor < '1950-01-01') return falha('Escolha uma data a partir de 1950.')
  if (r.valor > hoje) return falha('A data não pode ser no futuro.')
  return { ok: true, valor: r.valor }
}

export function validarTanqueCheio(entrada: unknown): Resultado<boolean> {
  return typeof entrada === 'boolean' ? { ok: true, valor: entrada } : falha('Diga se o tanque foi enchido ou não.')
}

// ---- Manutenção (PR 4) ----

export function validarNomeItem(entrada: unknown): Resultado<string> {
  if (typeof entrada !== 'string' || limpar(entrada) === '') return falha('Dê um nome ao item (ex.: Óleo e filtro).')
  const t = limpar(entrada)
  if (t.length < 2 || t.length > 60) return falha('O nome do item precisa ter de 2 a 60 letras.')
  return { ok: true, valor: t }
}

function inteiroOpcional(entrada: unknown, nome: string, max: number): Resultado<number | null> {
  if (vazio(entrada)) return { ok: true, valor: null }
  const n = typeof entrada === 'number' ? entrada : typeof entrada === 'string' ? Number(entrada.trim().replace(/\./g, '').replace(/\s*(km|meses?)$/i, '')) : NaN
  if (!Number.isInteger(n) || n < 1) return falha(`Informe ${nome} com números inteiros maiores que zero.`)
  if (n > max) return falha(`${nome.charAt(0).toUpperCase()}${nome.slice(1)} parece alto demais. Confira e tente de novo.`)
  return { ok: true, valor: n }
}

// Intervalo do item: a cada X km e/ou a cada X meses. Ao menos um dos dois.
export function validarIntervalo(km: unknown, meses: unknown): Resultado<{ aCadaKm: number | null; aCadaMeses: number | null }> {
  const k = inteiroOpcional(km, 'o intervalo em km', 500_000)
  if (!k.ok) return k
  const m = inteiroOpcional(meses, 'o intervalo em meses', 120)
  if (!m.ok) return m
  if (k.valor === null && m.valor === null) return falha('Informe a cada quantos km, a cada quantos meses, ou os dois.')
  return { ok: true, valor: { aCadaKm: k.valor, aCadaMeses: m.valor } }
}

// Descrição de um serviço avulso (sem item na lista): 2 a 80 letras.
export function validarDescricaoServico(entrada: unknown): Resultado<string> {
  if (typeof entrada !== 'string' || limpar(entrada).length < 2 || limpar(entrada).length > 80) return falha('Descreva o serviço avulso em 2 a 80 letras.')
  return { ok: true, valor: limpar(entrada) }
}

// ---- Vencimentos e CNH (PR 5) ----

// Nome do vencimento "outro" (vistoria, extintor...): 2 a 60 letras.
export function validarNomeVencimento(entrada: unknown): Resultado<string> {
  if (typeof entrada !== 'string' || limpar(entrada) === '') return falha('Dê um nome ao vencimento (ex.: Vistoria).')
  const t = limpar(entrada)
  if (t.length < 2 || t.length > 60) return falha('O nome precisa ter de 2 a 60 letras.')
  return { ok: true, valor: t }
}

// Data de vencimento: pode ser do passado (vencido) ou do futuro; de 1950 até 2100.
export function validarDataVencimento(entrada: unknown): Resultado<string> {
  const r = validarDataOpcional(entrada, 'o vencimento')
  if (!r.ok) return r
  if (r.valor === null) return falha('Informe a data do vencimento.')
  if (r.valor < '1950-01-01' || r.valor > '2100-12-31') return falha('Informe uma data entre 1950 e 2100.')
  return { ok: true, valor: r.valor }
}
