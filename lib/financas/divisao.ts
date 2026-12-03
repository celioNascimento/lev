import type { ParteDividida, TransacaoBruta } from './tipos'
import { validarValor } from './validar'

// Dividir um lançamento em várias categorias (ex.: salário + 1ª parcela do 13º). Funções puras.
// O total do lançamento nunca muda: a soma das partes é sempre exatamente o total, em centavos.
//
// O que fica salvo é a divisão de UM lançamento (`base` = o total dele quando foi dividido) ou de uma compra parcelada inteira
// (a divisão feita numa parcela vale como proporção das outras). Em cada lançamento a divisão é "resolvida": cada parte recebe
// valor × total ÷ base, e a última completa o que faltar para a soma bater.

export type ParteSalva = ParteDividida
export type DivisaoSalva = { base: number; partes: ParteSalva[] }

const MAX_PARTES = 10
const centavos = (n: number) => Math.round(n * 100)
const reais = (c: number) => c / 100

// Divide `total` (em reais, positivo) nas partes salvas. Devolve null se não der para dividir (total zero ou parte que sumiria).
export function resolverDivisao(total: number, d: DivisaoSalva): ParteDividida[] | null {
  const totalC = centavos(Math.abs(total))
  const baseC = centavos(d.base)
  if (totalC <= 0 || baseC <= 0 || d.partes.length < 2) return null
  const valores: number[] = []
  let usado = 0
  d.partes.forEach((p, i) => {
    const v = i === d.partes.length - 1 ? totalC - usado : totalC === baseC ? centavos(p.valor) : Math.round((totalC * centavos(p.valor)) / baseC)
    valores.push(v)
    usado += v
  })
  if (valores.some((v) => v <= 0)) return null
  return d.partes.map((p, i) => ({ grupo: p.grupo, sub: p.sub, natureza: p.natureza, valor: reais(valores[i]) }))
}

export type ErroDivisao = { ok: false; erro: string }
export type DivisaoValida = { ok: true; partes: ParteDividida[] }

// Confere as partes que a pessoa montou. `total` é o valor do lançamento (positivo). O valor da última parte é o que sobra.
export function validarPartes(total: number, partes: readonly { grupo?: string; sub?: string | null; natureza?: string; valor?: number }[]): DivisaoValida | ErroDivisao {
  if (partes.length < 2) return { ok: false, erro: 'Divida em pelo menos 2 partes.' }
  if (partes.length > MAX_PARTES) return { ok: false, erro: `No máximo ${MAX_PARTES} partes.` }
  const naturezas = new Set(partes.map((p) => p.natureza))
  if (naturezas.size !== 1 || ![...naturezas][0] || !['gasto', 'renda'].includes(String([...naturezas][0]))) {
    return { ok: false, erro: 'Todas as partes precisam ser da mesma natureza (gasto ou renda).' }
  }
  const natureza = [...naturezas][0] as 'gasto' | 'renda'
  let soma = 0
  const saida: ParteDividida[] = []
  for (const p of partes) {
    const grupo = typeof p.grupo === 'string' ? p.grupo.trim() : ''
    if (!grupo) return { ok: false, erro: 'Escolha a categoria de cada parte.' }
    if (typeof p.valor !== 'number' || !Number.isFinite(p.valor) || centavos(p.valor) <= 0) return { ok: false, erro: 'O valor de cada parte precisa ser maior que zero.' }
    soma += centavos(p.valor)
    saida.push({ grupo, sub: p.sub?.trim() ? p.sub.trim() : null, natureza, valor: reais(centavos(p.valor)) })
  }
  if (soma !== centavos(total)) return { ok: false, erro: 'A soma das partes precisa ser igual ao valor do lançamento.' }
  return { ok: true, partes: saida }
}

// Valor que falta para a soma das partes chegar ao total (em reais, nunca negativo). Serve para a tela preencher a última parte.
export function restoDaDivisao(total: number, valores: readonly number[]): number {
  const resto = centavos(total) - valores.reduce((s, v) => s + centavos(v), 0)
  return reais(Math.max(0, resto))
}

// Troca cada lançamento dividido pelas suas partes (cada parte é uma mini-movimentação: id `origem#ordem`, valor da parte, mesma
// data, conta, tags e demais marcas). Lançamento sem divisão passa como está.
export function expandirPartes(transacoes: readonly TransacaoBruta[]): TransacaoBruta[] {
  return transacoes.flatMap((t) => {
    const divisao = t.divisao
    if (!divisao || divisao.length < 2) return [t]
    const sinal = t.valor < 0 ? -1 : 1
    const { divisao: _tirada, ...resto } = t
    void _tirada
    return divisao.map((p, i) => ({
      ...resto,
      id: `${t.id}#${i + 1}`,
      valor: sinal * p.valor,
      parte: { origemId: t.id, ordem: i + 1, de: divisao.length, grupo: p.grupo, sub: p.sub, natureza: p.natureza },
    }))
  })
}

// Id do lançamento de verdade, mesmo quando recebe o id de uma parte.
export function idDoLancamento(t: Pick<TransacaoBruta, 'id' | 'parte'>): string {
  return t.parte?.origemId ?? t.id
}

// O id de uma parte é `origem#ordem`: devolve o id do lançamento de verdade (o mesmo id, se não for parte).
export function origemDoId(id: string): string {
  const i = id.indexOf('#')
  return i === -1 ? id : id.slice(0, i)
}

export const ehParte = (id: string) => id.includes('#')

// ---- Formulário da divisão (a folha "Dividir") ----

// Uma linha da folha: o valor é o texto digitado ("3.000,00"). O valor da ÚLTIMA linha não é digitado: é o que falta.
export type LinhaDivisao = { grupo: string; sub: string; valor: string }

const valorDaLinha = (texto: string): number => {
  if (!texto.trim()) return 0
  const r = validarValor(texto)
  return r.ok ? r.valor : 0
}

// O que falta para a soma chegar ao total (valor da última linha). Nunca negativo.
export function restoDasLinhas(total: number, linhas: readonly LinhaDivisao[]): number {
  return restoDaDivisao(total, linhas.slice(0, -1).map((l) => valorDaLinha(l.valor)))
}

// Tudo pronto para salvar: confere cada linha (valor digitado válido, categoria escolhida) e a soma.
export function montarEnvio(total: number, natureza: 'gasto' | 'renda', linhas: readonly LinhaDivisao[]): DivisaoValida | ErroDivisao {
  const partes: { grupo: string; sub: string | null; natureza: 'gasto' | 'renda'; valor: number }[] = []
  for (const [i, l] of linhas.entries()) {
    const ultima = i === linhas.length - 1
    let valor: number
    if (ultima) {
      valor = restoDasLinhas(total, linhas)
      if (valor <= 0) return { ok: false, erro: 'As partes anteriores já usam o valor todo. Diminua uma delas.' }
    } else {
      const r = validarValor(l.valor)
      if (!r.ok) return { ok: false, erro: `Parte ${i + 1}: ${r.erro}` }
      valor = r.valor
    }
    if (!l.grupo.trim()) return { ok: false, erro: `Escolha a categoria da parte ${i + 1}.` }
    partes.push({ grupo: l.grupo, sub: l.sub || null, natureza, valor })
  }
  return validarPartes(total, partes)
}

// Linhas iniciais: as partes que já existem, ou duas vazias (a segunda completa o resto).
export function linhasIniciais(partes: readonly ParteDividida[] | null, formatar: (n: number) => string): LinhaDivisao[] {
  if (partes && partes.length >= 2) return partes.map((p) => ({ grupo: p.grupo, sub: p.sub ?? '', valor: formatar(p.valor) }))
  return [{ grupo: '', sub: '', valor: '' }, { grupo: '', sub: '', valor: '' }]
}
