import { GRUPO_EM_PROCESSAMENTO } from './categorias'
import { normalizarTexto } from './classificar'
import { trechoGenerico } from './trecho'

// Validação dos dados digitados pela pessoa. Devolve o valor limpo ou uma mensagem em português.
export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })

export function validarGrupo(nome: unknown): Resultado<string> {
  if (typeof nome !== 'string') return falha('Escolha ou escreva uma categoria.')
  const limpo = nome.replace(/\s+/g, ' ').trim()
  if (limpo.length < 1) return falha('Escolha ou escreva uma categoria.')
  if (limpo.length > 40) return falha('O nome da categoria pode ter até 40 letras.')
  // Nome do Levia para o lançamento que a pessoa não pode ver: não vale como categoria (nem de gasto, nem de renda).
  if (normalizarTexto(limpo) === normalizarTexto(GRUPO_EM_PROCESSAMENTO)) return falha('Esse nome é reservado. Escolha outro.')
  return { ok: true, valor: limpo }
}

// Subcategoria opcional: vazia/ausente = sem subcategoria (valor null).
export function validarSub(nome: unknown): Resultado<string | null> {
  if (nome === undefined || nome === null || nome === '') return { ok: true, valor: null }
  if (typeof nome !== 'string') return falha('Escreva a subcategoria em texto.')
  const limpo = nome.replace(/\s+/g, ' ').trim()
  if (limpo === '') return { ok: true, valor: null }
  if (limpo.length > 40) return falha('A subcategoria pode ter até 40 letras.')
  return { ok: true, valor: limpo }
}

// Observação livre de uma compra. Vazia significa "apagar a observação".
export function validarNota(texto: unknown): Resultado<string> {
  if (texto === undefined || texto === null) return { ok: true, valor: '' }
  if (typeof texto !== 'string') return falha('Escreva a observação em texto.')
  const limpo = texto.replace(/\s+/g, ' ').trim()
  if (limpo.length > 200) return falha('A observação pode ter até 200 letras.')
  return { ok: true, valor: limpo }
}

// Nome curto do banco. Vazio significa "voltar ao nome original" e é tratado por quem chama.
export function validarApelido(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string') return falha('Escreva o nome do banco.')
  const limpo = texto.replace(/\s+/g, ' ').trim()
  if (limpo.length > 30) return falha('O nome do banco pode ter até 30 letras.')
  return { ok: true, valor: limpo }
}

// O trecho é guardado sem acento e em minúsculas: "Padaria São João" e "padaria sao joao" são a mesma regra.
export function validarTrecho(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string') return falha('Escreva o nome do estabelecimento.')
  const limpo = normalizarTexto(texto).replace(/\s+/g, ' ')
  if (limpo.length < 2) return falha('O nome do estabelecimento precisa ter pelo menos 2 letras.')
  if (limpo.length > 80) return falha('O nome do estabelecimento pode ter até 80 letras.')
  if (trechoGenerico(limpo)) return falha('Esse nome é genérico demais e pegaria compras de lugares diferentes. Escreva o nome do estabelecimento.')
  return { ok: true, valor: limpo }
}

// Aceita número ou texto no formato brasileiro ("8.500,50") e devolve reais com 2 casas.
export function validarValor(entrada: unknown): Resultado<number> {
  let n: number
  if (typeof entrada === 'number') n = entrada
  else if (typeof entrada === 'string') n = Number(entrada.trim().replace(/R\$\s?/i, '').replace(/\./g, '').replace(',', '.'))
  else return falha('Informe um valor.')
  if (!Number.isFinite(n) || n <= 0) return falha('Informe um valor maior que zero.')
  if (n > 10_000_000) return falha('Esse valor parece alto demais. Confira e tente de novo.')
  return { ok: true, valor: Math.round(n * 100) / 100 }
}

export function validarMesInicio(mes: unknown): Resultado<string> {
  if (typeof mes !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return falha('Escolha um mês válido.')
  return { ok: true, valor: `${mes}-01` }
}

export type RendaVigencia = { desde: string; valor: number }

// Renda que valia no mês: a mais recente cuja vigência começou até ele.
export function rendaDoMes(lista: RendaVigencia[], mes: string): number | null {
  const validas = lista.filter((r) => r.desde.slice(0, 7) <= mes).sort((a, b) => (a.desde < b.desde ? 1 : -1))
  return validas[0]?.valor ?? null
}

// Dia do mês (1 a 31) digitado pela pessoa.
export function validarDia(entrada: unknown, nome: string): Resultado<number> {
  const n = typeof entrada === 'number' ? entrada : typeof entrada === 'string' && entrada.trim() !== '' ? Number(entrada.trim()) : NaN
  if (!Number.isInteger(n) || n < 1 || n > 31) return falha(`Informe o dia ${nome} entre 1 e 31.`)
  return { ok: true, valor: n }
}

// Total da fatura digitado do app: pode ser zero (fatura zerada), nunca negativo.
export function validarTotalFatura(entrada: unknown): Resultado<number> {
  if (typeof entrada === 'string' && entrada.trim() === '0') return { ok: true, valor: 0 }
  if (typeof entrada === 'number' && entrada === 0) return { ok: true, valor: 0 }
  const r = validarValor(entrada)
  return r.ok ? r : falha('Informe o total da fatura, como aparece no app (ex.: 3.402,86).')
}

// Data opcional AAAA-MM-DD (campo de data do navegador). Vazia = não informada (null).
export function validarDataOpcional(entrada: unknown, nome: string): Resultado<string | null> {
  if (entrada === undefined || entrada === null || (typeof entrada === 'string' && entrada.trim() === '')) return { ok: true, valor: null }
  if (typeof entrada !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entrada)) return falha(`Escolha uma data válida para ${nome}.`)
  const d = new Date(`${entrada}T12:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== entrada) return falha(`Escolha uma data válida para ${nome}.`)
  return { ok: true, valor: entrada }
}
