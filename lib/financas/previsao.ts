import { classificar } from './classificar'
import { detectarParcela } from './cartao'
import { deslocarMes } from './periodo'
import { resumoDoMes } from './resumo-mes'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Previsão de meses futuros. Funções puras, sem banco nem rede.
//
// Gasto previsto = parcelas que ainda vão chegar (valor certo) + média, por categoria, do que
// NÃO é parcela nos últimos meses fechados. Parcelas ficam fora da média para não contar em dobro.

export const MESES_A_FRENTE = 12
const MESES_NA_MEDIA = 3

export type ParcelaPrevista = {
  descricao: string // sem o "3/5" do fim
  grupo: string
  valor: number
  atual: number // número da parcela que chega neste mês
  total: number
}

export type LinhaPrevisao = { grupo: string; parcelas: number; media: number; total: number }

export type Previsao = {
  mes: string
  parcelas: ParcelaPrevista[]
  totalParcelas: number
  totalMedia: number
  gastoPrevisto: number
  renda: number | null
  sobraPrevista: number | null // renda - gasto previsto; null sem renda cadastrada
  porGrupo: LinhaPrevisao[]
  mesesNaMedia: string[] // meses fechados usados (AAAA-MM); vazio = sem base para a média
}

const centavos = (n: number) => Math.round(n * 100) / 100

export function limiteFuturo(hoje: string): string {
  return deslocarMes(hoje, MESES_A_FRENTE)
}

export function semSufixoParcela(descricao: string): string {
  return descricao.replace(/\s*[*-]?\s*\d{1,2}\/\d{1,2}\s*$/, '').trim()
}

const parcelaDe = (t: TransacaoBruta) => t.parcela ?? detectarParcela(t.descricao)

// Compra parcelada = compra no cartão com parcela. Estorno não entra.
function ehParcela(t: TransacaoBruta, regras: RegraUsuario[]): boolean {
  if (t.contaTipo !== 'CREDIT' || !parcelaDe(t)) return false
  return classificar(t, regras).natureza === 'gasto'
}

type ParcelaVista = { chave: string; mes: string; dia: string; atual: number; total: number; valor: number; descricao: string; grupo: string }

// Uma compra parcelada aparece uma vez por mês ("2/5", "3/5"...). Fica só a parcela mais
// recente de cada compra e projeta as que faltam a partir dela.
function ultimasParcelas(transacoes: TransacaoBruta[], regras: RegraUsuario[]): ParcelaVista[] {
  const porCompra = new Map<string, ParcelaVista>()
  for (const t of transacoes) {
    const p = parcelaDe(t)
    if (!p || !ehParcela(t, regras)) continue
    const c = classificar(t, regras)
    const descricao = semSufixoParcela(t.descricao)
    const valor = centavos(-c.fluxo)
    const chave = `${descricao.toLowerCase()}|${p.total}|${Math.round(valor)}`
    const vista: ParcelaVista = { chave, mes: c.mes, dia: t.data, atual: p.atual, total: p.total, valor, descricao, grupo: c.grupo }
    const atual = porCompra.get(chave)
    if (!atual || vista.atual > atual.atual || (vista.atual === atual.atual && vista.dia > atual.dia)) porCompra.set(chave, vista)
  }
  return [...porCompra.values()]
}

export function parcelasDoMes(transacoes: TransacaoBruta[], mes: string, hoje: string, regras: RegraUsuario[] = []): ParcelaPrevista[] {
  if (mes <= hoje) return []
  const lista: ParcelaPrevista[] = []
  for (const v of ultimasParcelas(transacoes, regras)) {
    for (let k = 1; v.atual + k <= v.total; k++) {
      const mesDaParcela = deslocarMes(v.mes, k)
      if (mesDaParcela === mes) lista.push({ descricao: v.descricao, grupo: v.grupo, valor: v.valor, atual: v.atual + k, total: v.total })
    }
  }
  return lista.sort((a, b) => b.valor - a.valor)
}

// Meses fechados (antes do atual) que têm dados. O primeiro mês com dados pode ser parcial
// (a leitura começa no meio do mês), então só entra se houver outro mês depois dele.
export function mesesDaMedia(transacoes: TransacaoBruta[], hoje: string, regras: RegraUsuario[] = []): string[] {
  const comDados = new Set<string>()
  for (const t of transacoes) comDados.add(classificar(t, regras).mes)
  const ordenados = [...comDados].sort()
  const primeiro = ordenados[0]
  const candidatos: string[] = []
  for (let k = 1; k <= MESES_NA_MEDIA; k++) {
    const m = deslocarMes(hoje, -k)
    if (comDados.has(m) && m !== primeiro) candidatos.push(m)
  }
  return candidatos.sort()
}

export function montarPrevisao(
  transacoes: TransacaoBruta[],
  mes: string,
  hoje: string,
  regras: RegraUsuario[] = [],
  renda: number | null = null,
): Previsao {
  const parcelas = parcelasDoMes(transacoes, mes, hoje, regras)
  const meses = mesesDaMedia(transacoes, hoje, regras)

  // Média por categoria do que não é parcela, dividida pelo número de meses usados (mês sem gasto conta zero).
  const semParcelas = transacoes.filter((t) => !ehParcela(t, regras))
  const somaPorGrupo = new Map<string, number>()
  for (const m of meses) {
    for (const g of resumoDoMes(semParcelas, m, regras).porGrupo) somaPorGrupo.set(g.grupo, (somaPorGrupo.get(g.grupo) ?? 0) + g.total)
  }
  const mediaPorGrupo = new Map<string, number>()
  if (meses.length > 0) {
    for (const [g, soma] of somaPorGrupo) {
      const media = centavos(soma / meses.length)
      if (media >= 1) mediaPorGrupo.set(g, media)
    }
  }

  const parcelasPorGrupo = new Map<string, number>()
  for (const p of parcelas) parcelasPorGrupo.set(p.grupo, (parcelasPorGrupo.get(p.grupo) ?? 0) + p.valor)

  const grupos = new Set([...mediaPorGrupo.keys(), ...parcelasPorGrupo.keys()])
  const porGrupo = [...grupos]
    .map((grupo) => {
      const p = centavos(parcelasPorGrupo.get(grupo) ?? 0)
      const media = mediaPorGrupo.get(grupo) ?? 0
      return { grupo, parcelas: p, media, total: centavos(p + media) }
    })
    .sort((a, b) => b.total - a.total)

  const totalParcelas = centavos(parcelas.reduce((s, p) => s + p.valor, 0))
  const totalMedia = centavos([...mediaPorGrupo.values()].reduce((s, v) => s + v, 0))
  const gastoPrevisto = centavos(totalParcelas + totalMedia)
  return {
    mes,
    parcelas,
    totalParcelas,
    totalMedia,
    gastoPrevisto,
    renda,
    sobraPrevista: renda === null ? null : centavos(renda - gastoPrevisto),
    porGrupo,
    mesesNaMedia: meses,
  }
}
