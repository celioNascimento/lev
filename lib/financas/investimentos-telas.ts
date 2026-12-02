// Regras das duas telas de Investimentos: a visão geral (rosca por instituição) e a tela de uma instituição
// (rosca por tipo e os ativos). Só conta, sem React e sem banco.
import { instituicaoDe, montarPainelInvestimentos, type Investimento, type InstituicaoDaArvore, type PainelInvestimentos } from '@/lib/financas/investimentos'

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '')

// O endereço de uma instituição: "Bolsa (B3)" -> "bolsa-b3", "Tesouro Nacional" -> "tesouro-nacional".
export function slugInstituicao(rotulo: string): string {
  return semAcento(rotulo).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'instituicao'
}

// A rosca tem no máximo 6 fatias com cor própria; o que passar disso se junta em "Outros".
export const MAX_FATIAS_ROSCA = 6

export type FatiaRosca = { rotulo: string; valor: number; pct: number; outros: boolean }

const centavos = (n: number) => Math.round(n * 100) / 100
const pct1 = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0)

// Quando há mais de 6 partes, da 6ª em diante ficam todas na cor de "Outros". Vale para a rosca e para a lista ao lado.
export function ehOutros(posicao: number, quantidade: number): boolean {
  return quantidade > MAX_FATIAS_ROSCA && posicao >= MAX_FATIAS_ROSCA - 1
}

export function fatiasDaRosca(partes: { rotulo: string; total: number }[]): FatiaRosca[] {
  const validas = partes.filter((p) => p.total > 0).sort((a, b) => b.total - a.total)
  const total = validas.reduce((s, p) => s + p.total, 0)
  const proprias = validas.length > MAX_FATIAS_ROSCA ? validas.slice(0, MAX_FATIAS_ROSCA - 1) : validas
  const resto = validas.slice(proprias.length)
  const fatias: FatiaRosca[] = proprias.map((p) => ({ rotulo: p.rotulo, valor: centavos(p.total), pct: pct1(p.total, total), outros: false }))
  if (resto.length > 0) {
    const soma = resto.reduce((s, p) => s + p.total, 0)
    fatias.push({ rotulo: 'Outros', valor: centavos(soma), pct: pct1(soma, total), outros: true })
  }
  return fatias
}

export type DadosDaInstituicao = {
  // A instituição com seus tipos e ativos. Vem da carteira inteira, então "dar a mesma categoria aos outros do mesmo tipo" continua valendo para todas.
  instituicao: InstituicaoDaArvore
  // O trio (aplicado, total, lucro) só desta instituição.
  painel: PainelInvestimentos
  // As categorias que a pessoa já criou, para sugerir ao dar uma a um ativo.
  sugestoes: string[]
}

// null = não existe instituição com esse endereço (a rota responde 404).
export function dadosDaInstituicao(lista: Investimento[], slug: string): DadosDaInstituicao | null {
  const carteira = montarPainelInvestimentos(lista)
  const instituicao = carteira.arvore.find((i) => slugInstituicao(i.rotulo) === slug)
  if (!instituicao) return null
  const daInstituicao = lista.filter((i) => i.saldo > 0 && slugInstituicao(instituicaoDe(i)) === slug)
  return { instituicao, painel: montarPainelInvestimentos(daInstituicao), sugestoes: carteira.categorias }
}
