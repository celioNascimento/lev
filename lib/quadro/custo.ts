import { formatarReais } from '@/lib/financas/formatar'
import { validarValor } from '@/lib/financas/validar'
import { diasDoCompromisso, type Compromisso } from './agenda'

// Custo previsto de um compromisso (docs/passagem-muse-orcamento.md, PR 3). Só adulto vê e mexe: filho não vê o dinheiro da casa.
// Quando o compromisso se repete, o valor vale POR OCORRÊNCIA (decisão do Célio, 12/12).

export const MAX_CATEGORIA_CUSTO = 80

export type Custo = { compromissoId: string; valor: number; categoria: string }

// O que a tela mostra de cada compromisso/mês: quantas vezes acontece no mês, o total e como fica o orçamento da categoria.
// Chave no mapa: `${compromissoId}|${AAAA-MM}`.
export type ImpactoDoCusto = {
  vezes: number
  total: number
  teto: number | null
  restanteAposValor: number | null
  cabe: boolean | null
}

export const chaveDoImpacto = (compromissoId: string, mes: string) => `${compromissoId}|${mes}`

export type CustoValidado = { valor: number; categoria: string }

// Os dois campos vazios = tirar o custo (valor nulo). Valor sem categoria (ou o contrário) é erro: sem categoria o Levia não calcula o impacto.
export function validarCusto(e: { valor?: unknown; categoria?: unknown }): { ok: true; valor: CustoValidado | null } | { ok: false; erro: string } {
  const texto = typeof e.valor === 'string' ? e.valor.trim() : e.valor
  const semValor = texto === undefined || texto === null || texto === ''
  const categoria = typeof e.categoria === 'string' ? e.categoria.replace(/\s+/g, ' ').trim() : ''
  if (e.categoria !== undefined && e.categoria !== null && typeof e.categoria !== 'string') return { ok: false, erro: 'Escolha a categoria.' }
  if (semValor && categoria === '') return { ok: true, valor: null }
  if (semValor) return { ok: false, erro: 'Informe o custo previsto ou deixe a categoria em branco.' }
  if (categoria === '') return { ok: false, erro: 'Escolha a categoria do custo, para o Levia calcular o orçamento.' }
  if (categoria.length > MAX_CATEGORIA_CUSTO) return { ok: false, erro: `A categoria pode ter até ${MAX_CATEGORIA_CUSTO} letras.` }
  const v = validarValor(texto)
  if (!v.ok) return { ok: false, erro: v.erro }
  return { ok: true, valor: { valor: v.valor, categoria } }
}

// Quantas vezes o compromisso acontece no mês (AAAA-MM). Sem repetição: 1 se cai no mês, senão 0.
export function ocorrenciasNoMes(c: Pick<Compromisso, 'dia' | 'repete' | 'repeteAte'>, mes: string): number {
  return diasDoCompromisso(c, `${mes}-01`, `${mes}-31`).length
}

const centavos = (n: number) => Math.round(n * 100) / 100

// Total do custo no mês: valor por ocorrência vezes as vezes que acontece (no mínimo 1: a ocorrência que a tela mostra existe).
export function totalDoCusto(valor: number, vezes: number): number {
  return centavos(valor * Math.max(1, vezes))
}

const nomeDoMes = (mes: string) => new Date(`${mes}-01T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })

// A linha de impacto. O Levia faz a conta; aqui só vira texto. Sempre "só este compromisso": outros compromissos da mesma categoria não entram.
export function textoDoImpacto(categoria: string, mes: string, valor: number, i: ImpactoDoCusto): string[] {
  const linhas: string[] = []
  if (i.vezes > 1) linhas.push(`${formatarReais(valor)} × ${i.vezes} vezes em ${nomeDoMes(mes)} = ${formatarReais(i.total)}.`)
  if (i.teto === null || i.restanteAposValor === null) {
    linhas.push(`${categoria} não tem orçamento definido; este custo não entra em nenhum teto.`)
  } else if (i.restanteAposValor >= 0) {
    linhas.push(`Só com este compromisso, sobram ${formatarReais(i.restanteAposValor)} do orçamento de ${categoria} em ${nomeDoMes(mes)}.`)
  } else {
    linhas.push(`Só com este compromisso, passa ${formatarReais(-i.restanteAposValor)} do orçamento de ${categoria} em ${nomeDoMes(mes)}.`)
  }
  return linhas
}

export const podeVerCusto = (papel: string) => papel === 'adulto'
