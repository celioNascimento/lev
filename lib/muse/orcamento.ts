// Orçamento e previsão para o Muse (docs/passagem-muse-orcamento.md). Só regras puras, sem banco nem rede.
// Tudo sai agregado (por categoria e por mês) e passa pela lista branca. O presente oculto é tirado ANTES de chamar estas funções
// (services/muse-orcamento-leitores.ts usa `semPresenteOculto`), para nenhum número revelar o presente.
// Mês de um gasto = o do calendário, pela data da compra (o mesmo critério das telas Saúde e Orçamentos).

import { ehEmProcessamento } from '@/lib/financas/categorias'
import { classificar, normalizarTexto } from '@/lib/financas/classificar'
import { MESES_A_FRENTE, type Previsao } from '@/lib/financas/previsao'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

// O `+ 0` troca -0 por 0 (um "restante" de -0 seria estranho de ler).
const centavos = (n: number) => Math.round(n * 100) / 100 + 0

export const MESES_PADRAO = 3
export const MAX_CATEGORIA = 80
export const MAX_VALOR = 999_999_999.99

// "meses" ausente = 3; inteiro de 1 a 12. Qualquer outra coisa = nulo, e a rota responde 400.
export function mesesPedidos(valor: string | null): number | null {
  if (valor === null || valor === '') return MESES_PADRAO
  if (!/^\d{1,2}$/.test(valor)) return null
  const n = Number(valor)
  return n >= 1 && n <= MESES_A_FRENTE ? n : null
}

// Valor em reais: número positivo com ponto e até 2 casas ("150", "150.5", "150.50"). Vírgula, sinal, expoente e texto são recusados.
export function valorPedido(valor: string | null): number | null {
  if (valor === null || !/^\d{1,9}(\.\d{1,2})?$/.test(valor)) return null
  const n = Number(valor)
  return n > 0 && n <= MAX_VALOR ? n : null
}

export function categoriaPedida(valor: string | null): string | null {
  const nome = valor?.trim() ?? ''
  return nome.length >= 1 && nome.length <= MAX_CATEGORIA ? nome : null
}

// ---- gastos do mês, por categoria e subcategoria ----

// Uma "folha": o gasto de uma categoria numa subcategoria (sub nula = gasto da categoria sem subcategoria).
// A soma das folhas de uma categoria é o gasto dela no mês; nada é contado em dobro.
export type FolhaDeGasto = { grupo: string; sub: string | null; total: number }

export function folhasDoMes(transacoes: readonly TransacaoBruta[], mes: string, regras: RegraUsuario[] = []): FolhaDeGasto[] {
  const soma = new Map<string, FolhaDeGasto>()
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.mes !== mes) continue
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    // "Em processamento" é o lugar do que está escondido (presente oculto): não vira categoria para o Muse.
    if (ehEmProcessamento(c.grupo)) continue
    const chave = `${c.grupo}\u0000${c.sub ?? ''}`
    const atual = soma.get(chave) ?? { grupo: c.grupo, sub: c.sub, total: 0 }
    atual.total -= c.fluxo
    soma.set(chave, atual)
  }
  return [...soma.values()]
    .map((f) => ({ ...f, total: centavos(f.total) }))
    .filter((f) => f.total !== 0)
    .sort((a, b) => b.total - a.total || a.grupo.localeCompare(b.grupo, 'pt-BR') || (a.sub ?? '').localeCompare(b.sub ?? '', 'pt-BR'))
}

export const gastosPorCategoriaParaOMuse = (folhas: readonly FolhaDeGasto[]): Record<string, unknown>[] => aplicarListaBrancaEmLista('gastos-por-categoria', folhas)

const gastoDoGrupo = (folhas: readonly FolhaDeGasto[], grupo: string) => centavos(folhas.filter((f) => f.grupo === grupo).reduce((s, f) => s + f.total, 0))
const gastoDaSub = (folhas: readonly FolhaDeGasto[], grupo: string, sub: string) => centavos(folhas.filter((f) => f.grupo === grupo && f.sub === sub).reduce((s, f) => s + f.total, 0))

// ---- orçamentos ----

export type TetosDoOrcamento = { orcamentos: Record<string, number>; orcamentosSub: Record<string, Record<string, number>> }

// Uma linha por teto: da categoria (sub nula) e de cada subcategoria que tem teto. Só tetos maiores que zero.
// percentualUsado = gasto / teto (pode passar de 100); restante = teto - gasto (negativo = estourou). Mais usado primeiro.
export function orcamentosParaOMuse(folhas: readonly FolhaDeGasto[], tetos: TetosDoOrcamento): Record<string, unknown>[] {
  const linha = (grupo: string, sub: string | null, teto: number, gasto: number) => ({ grupo, sub, teto: centavos(teto), gasto, percentualUsado: centavos((gasto / teto) * 100), restante: centavos(teto - gasto) })
  const doGrupo = Object.entries(tetos.orcamentos)
    .filter(([grupo, teto]) => teto > 0 && !ehEmProcessamento(grupo))
    .map(([grupo, teto]) => linha(grupo, null, teto, gastoDoGrupo(folhas, grupo)))
  const dasSubs = Object.entries(tetos.orcamentosSub).flatMap(([grupo, subs]) =>
    ehEmProcessamento(grupo) ? [] : Object.entries(subs).filter(([, teto]) => teto > 0).map(([sub, teto]) => linha(grupo, sub, teto, gastoDaSub(folhas, grupo, sub))),
  )
  return aplicarListaBrancaEmLista(
    'orcamentos',
    [...doGrupo, ...dasSubs].sort((a, b) => b.percentualUsado - a.percentualUsado || a.grupo.localeCompare(b.grupo, 'pt-BR') || (a.sub ?? '').localeCompare(b.sub ?? '', 'pt-BR')),
  )
}

// ---- previsão ----

// Um item por mês futuro: entra (a renda cadastrada, nula se não houver), sai (gasto previsto) e sobra (nula sem renda).
// Quem monta as previsões passa a lista de projetos vazia: projetos ficam fora do que vai ao Muse.
export const previsaoParaOMuse = (previsoes: readonly Previsao[]): Record<string, unknown>[] =>
  aplicarListaBrancaEmLista('previsao', previsoes.map((p) => ({ mes: p.mes, entra: p.renda, sai: p.gastoPrevisto, sobra: p.sobraPrevista })))

// ---- impacto de um valor no orçamento ----

// Acha o nome oficial da categoria, sem olhar maiúsculas e acentos. Nome que não existe = nulo (a rota responde 404).
export function acharCategoria(pedida: string, conhecidas: Iterable<string>): string | null {
  const alvo = normalizarTexto(pedida)
  for (const nome of conhecidas) if (!ehEmProcessamento(nome) && normalizarTexto(nome) === alvo) return nome
  return null
}

export type EntradaDoImpacto = {
  categoria: string // nome oficial (de acharCategoria)
  mes: string
  valor: number
  // Teto da categoria; nulo se ela não tem orçamento.
  teto: number | null
  // Gasto da categoria no mês (mês atual ou passado: o que já saiu; mês futuro: o previsto).
  gasto: number
  // O que sobra do mês (mês atual ou passado: a sobra do caixa; mês futuro: a sobra prevista). Nulo se não dá para calcular (sem renda).
  sobraDoMes: number | null
}

// O Levia faz a conta; o Muse só explica. Sem teto, não há "cabe": teto, restante, restanteAposValor e cabe saem nulos.
export function impactoParaOMuse(e: EntradaDoImpacto): Record<string, unknown> {
  const gasto = centavos(e.gasto)
  const restante = e.teto === null ? null : centavos(e.teto - gasto)
  const restanteAposValor = e.teto === null ? null : centavos(e.teto - gasto - e.valor)
  return aplicarListaBranca('impacto', {
    categoria: e.categoria,
    mes: e.mes,
    valor: centavos(e.valor),
    teto: e.teto === null ? null : centavos(e.teto),
    gasto,
    restante,
    restanteAposValor,
    cabe: restanteAposValor === null ? null : restanteAposValor >= 0,
    sobraDoMesAposValor: e.sobraDoMes === null ? null : centavos(e.sobraDoMes - e.valor),
  })
}
