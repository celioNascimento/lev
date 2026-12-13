import { formatarReais } from './formatar'
import type { Aviso } from './contas-a-pagar-push'
import type { FolhaDeGasto, TetosDoOrcamento } from '@/lib/muse/orcamento'

// Regras puras dos avisos de orçamento no celular (docs/passagem-avisos-cartao-orcamento.md, PR 3).
// Sem banco, sem rede e sem relógio: quem chama diz qual é o mês. Decisões do Célio (13/12):
//  - perto do teto (80% ou mais, ainda abaixo de 100%): entra no resumo das 8h;
//  - estourou (100% ou mais): aviso na hora, depois do lançamento, da importação e da leitura do banco;
//  - um aviso por categoria (ou subcategoria) e por limiar em cada mês; se o teto mudar, vale como começo limpo;
//  - subcategoria e categoria no mesmo limiar: um aviso só, o da subcategoria;
//  - só o mês atual (gasto de mês passado nunca avisa).
// O gasto de cada linha é o mesmo das telas Saúde e Orçamentos e do Muse (`folhasDoMes`, sem presente oculto).

export const LIMIAR_PERTO = 80
export const LIMIAR_ESTOUROU = 100
export const URL_DO_AVISO_DE_ORCAMENTO = '/contas/orcamentos'
// As chaves de "já avisei" começam por "cartao:" para herdar a guarda longa (120 dias) das chaves do grupo, sem mudar a limpeza.
export const PREFIXO_DAS_CHAVES_DE_ORCAMENTO = 'cartao:orc:'
const MAX_NOMES = 3

export type TipoDeEventoDeOrcamento = 'perto' | 'estourou'

export type EventoDeOrcamento = {
  tipo: TipoDeEventoDeOrcamento
  chave: string
  grupo: string
  sub: string | null
  teto: number
  gasto: number
  percentual: number
}

const centavos = (n: number) => Math.round(n * 100) / 100
const nomeDaLinha = (e: { grupo: string; sub: string | null }) => (e.sub ? `${e.grupo} › ${e.sub}` : e.grupo)

// O teto entra na chave (em centavos): mudar o teto cria uma chave nova, e o aviso volta a valer para o novo teto.
function chaveDe(tipo: TipoDeEventoDeOrcamento, casaId: string, mes: string, grupo: string, sub: string | null, teto: number): string {
  return `${PREFIXO_DAS_CHAVES_DE_ORCAMENTO}${tipo}:${casaId}:${mes}:${grupo}\u001f${sub ?? ''}:${Math.round(teto * 100)}`
}

// O que merece aviso agora, linha por linha (categoria e subcategoria com teto). Estourou tem prioridade: quem passou de 100% não gera "perto".
export function eventosDeOrcamento(e: { casaId: string; mes: string; folhas: readonly FolhaDeGasto[]; tetos: TetosDoOrcamento }): EventoDeOrcamento[] {
  const doGrupo = (grupo: string) => centavos(e.folhas.filter((f) => f.grupo === grupo).reduce((s, f) => s + f.total, 0))
  const daSub = (grupo: string, sub: string) => centavos(e.folhas.filter((f) => f.grupo === grupo && f.sub === sub).reduce((s, f) => s + f.total, 0))

  const linhas: { grupo: string; sub: string | null; teto: number; gasto: number }[] = [
    ...Object.entries(e.tetos.orcamentos).map(([grupo, teto]) => ({ grupo, sub: null, teto, gasto: doGrupo(grupo) })),
    ...Object.entries(e.tetos.orcamentosSub).flatMap(([grupo, subs]) => Object.entries(subs).map(([sub, teto]) => ({ grupo, sub, teto, gasto: daSub(grupo, sub) }))),
  ]

  const eventos: EventoDeOrcamento[] = []
  for (const l of linhas) {
    if (!(l.teto > 0) || l.gasto <= 0) continue
    const percentual = (l.gasto / l.teto) * 100
    const tipo: TipoDeEventoDeOrcamento | null = percentual >= LIMIAR_ESTOUROU ? 'estourou' : percentual >= LIMIAR_PERTO ? 'perto' : null
    if (!tipo) continue
    eventos.push({ tipo, chave: chaveDe(tipo, e.casaId, e.mes, l.grupo, l.sub, l.teto), grupo: l.grupo, sub: l.sub, teto: centavos(l.teto), gasto: l.gasto, percentual: Math.floor(percentual) })
  }

  // Categoria e subcategoria no mesmo limiar: fica só a subcategoria.
  const subsPorLimiar = new Set(eventos.filter((v) => v.sub !== null).map((v) => `${v.tipo}\u0000${v.grupo}`))
  return eventos
    .filter((v) => v.sub !== null || !subsPorLimiar.has(`${v.tipo}\u0000${v.grupo}`))
    .sort((a, b) => b.percentual - a.percentual || nomeDaLinha(a).localeCompare(nomeDaLinha(b), 'pt-BR'))
}

// ---- textos ----

const lista = (nomes: string[]) => (nomes.length <= MAX_NOMES ? nomes.join(', ') : `${nomes.slice(0, MAX_NOMES).join(', ')} e mais ${nomes.length - MAX_NOMES}`)

// Um aviso só para tudo o que estourou de uma vez (importação em lote não vira uma enxurrada). `null` quando nada estourou.
export function avisoDeEstouro(eventos: readonly EventoDeOrcamento[], comValor: boolean): Aviso | null {
  const estouros = eventos.filter((v) => v.tipo === 'estourou')
  if (estouros.length === 0) return null
  const tag = 'orcamento-estourou'
  if (estouros.length === 1) {
    const v = estouros[0]
    const valor = comValor ? `: ${formatarReais(v.gasto)} de ${formatarReais(v.teto)}` : ''
    return { titulo: 'Orçamento estourou', corpo: `${nomeDaLinha(v)}${valor}`, url: URL_DO_AVISO_DE_ORCAMENTO, tag }
  }
  return { titulo: `${estouros.length} orçamentos estouraram`, corpo: lista(estouros.map(nomeDaLinha)), url: URL_DO_AVISO_DE_ORCAMENTO, tag }
}

// Frase única para o resumo das 8h: "Orçamento perto do teto: Mercado 85%, Lazer 90%". `null` quando nada está perto.
export function linhaDoResumoDeOrcamento(eventos: readonly EventoDeOrcamento[]): string | null {
  const perto = eventos.filter((v) => v.tipo === 'perto')
  if (perto.length === 0) return null
  return `Orçamento perto do teto: ${lista(perto.map((v) => `${nomeDaLinha(v)} ${v.percentual}%`))}`
}
