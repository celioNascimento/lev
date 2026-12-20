import {
  CATEGORIAS_INVESTIMENTO,
  CATEGORIA_PAGAMENTO_FATURA,
  CATEGORIA_TRANSFERENCIA_PROPRIA,
  GRUPO_EM_PROCESSAMENTO,
  SEM_CATEGORIA_RENDA,
  grupoDaCategoria,
  rendaDaCategoria,
} from './categorias'
import { subDaCategoria } from './subcategorias'
import { contemTrecho, trechoGenerico } from './trecho'
import type { Classificada, Natureza, RegraUsuario, TransacaoBruta } from './tipos'

export const FUSO = 'America/Sao_Paulo'

export function normalizarTexto(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function mesLocal(iso: string, fuso = FUSO): string {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit' })
    .formatToParts(new Date(iso))
  const ano = partes.find((p) => p.type === 'year')?.value
  const mes = partes.find((p) => p.type === 'month')?.value
  return `${ano}-${mes}`
}

export function diaLocal(iso: string, fuso = FUSO): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

// Hora do lançamento no fuso da casa (HH:MM). O banco informa a hora da compra; serve para distinguir compras iguais.
export function horaLocal(iso: string, fuso = FUSO): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))
}

// Lançamento feito à mão não tem hora de verdade (a data é só o dia): sem hora.
export function horaDoLancamento(t: { data: string; manual?: boolean }): string | null {
  return t.manual ? null : horaLocal(t.data)
}

// Conta corrente: o Pluggy já manda negativo para saída. Cartão: compra vem positiva
// e estorno/pagamento negativo, o oposto. Aqui tudo vira "positivo = entrou".
export function fluxoNormalizado(t: Pick<TransacaoBruta, 'valor' | 'contaTipo'>): number {
  return t.contaTipo === 'CREDIT' ? -t.valor : t.valor
}

const PAGAMENTO_FATURA_NA_CONTA = /(pagamento|pgto|pag)\s+(de\s+)?fatura|fatura\s+(do\s+)?cart/

function naturezaDe(t: TransacaoBruta, fluxo: number, porRegraDeRenda = false): Natureza {
  // Marcada como renda pela pessoa (ou com categoria de renda escolhida): vale mesmo que o banco a trate como transferência da mesma pessoa.
  if ((t.renda || porRegraDeRenda) && t.contaTipo === 'BANK' && fluxo > 0) return 'entrada'
  if (t.categoria === CATEGORIA_PAGAMENTO_FATURA) return 'pagamento_fatura'
  if (t.contaTipo === 'BANK' && PAGAMENTO_FATURA_NA_CONTA.test(normalizarTexto(t.descricao))) {
    return 'pagamento_fatura'
  }
  if (t.categoria === CATEGORIA_TRANSFERENCIA_PROPRIA) return 'transferencia_propria'
  if (t.categoria && CATEGORIAS_INVESTIMENTO.includes(t.categoria)) return 'investimento'
  if (fluxo < 0) return 'gasto'
  return t.contaTipo === 'CREDIT' ? 'estorno' : 'entrada'
}

// A correção de uma compra específica vale mais que a regra por trecho. Regra de gasto só vale para gasto/estorno; de renda, só para entrada.
function acharRegra(t: TransacaoBruta, regras: RegraUsuario[], natureza: 'gasto' | 'renda'): RegraUsuario | undefined {
  const doTipo = (r: RegraUsuario) => (r.natureza ?? 'gasto') === natureza
  return (
    regras.find((r) => doTipo(r) && r.transacaoId === t.id) ??
    regras.find((r) => doTipo(r) && !r.transacaoId && r.contem && r.contem.trim() !== '' && !trechoGenerico(r.contem) && contemTrecho(t.descricao, r.contem))
  )
}

// Parte de um lançamento dividido: a categoria dela vale no lugar de qualquer regra (como uma correção da compra específica).
function regraDaParte(t: TransacaoBruta, natureza: 'gasto' | 'renda'): RegraUsuario | undefined {
  if (!t.parte || t.parte.natureza !== natureza) return undefined
  return { grupo: t.parte.grupo, sub: t.parte.sub ?? undefined, transacaoId: t.id, natureza }
}

// Lançamento escondido de quem lê: vale nos totais (gasto ou entrada pelo sentido do dinheiro), mas sem categoria nem regra.
function classificarReservada(t: TransacaoBruta, fluxo: number): Classificada {
  const natureza: Natureza = fluxo < 0 ? 'gasto' : t.contaTipo === 'CREDIT' ? 'estorno' : 'entrada'
  return { id: t.id, grupo: GRUPO_EM_PROCESSAMENTO, sub: null, natureza, fluxo, mes: mesLocal(t.data), porRegra: false, categoriaRenda: natureza === 'entrada' ? GRUPO_EM_PROCESSAMENTO : null, rendaPorRegra: false }
}

export function classificar(t: TransacaoBruta, regras: RegraUsuario[] = []): Classificada {
  const fluxo = fluxoNormalizado(t)
  if (t.reservada) return classificarReservada(t, fluxo)
  const regra = regraDaParte(t, 'gasto') ?? acharRegra(t, regras, 'gasto')
  const espelho = Boolean(t.espelhoSalario) && t.contaTipo === 'BANK' && fluxo > 0
  const regraRenda = t.contaTipo === 'BANK' && fluxo > 0 && !espelho ? (regraDaParte(t, 'renda') ?? acharRegra(t, regras, 'renda')) : undefined
  const natureza = espelho ? 'transferencia_propria' : naturezaDe(t, fluxo, Boolean(regraRenda))
  const grupoDoBanco = grupoDaCategoria(t.categoria)
  // A subcategoria do banco só vale enquanto a compra está no grupo dele; se a pessoa a levou para outro grupo, vale a dela.
  const sub = regra ? (regra.sub ?? (regra.grupo === grupoDoBanco ? subDaCategoria(t.categoria) : null)) : subDaCategoria(t.categoria)
  return {
    id: t.id,
    grupo: regra ? regra.grupo : grupoDoBanco,
    sub,
    natureza,
    fluxo,
    mes: t.mesCompetencia ?? mesLocal(t.data),
    porRegra: Boolean(regra),
    categoriaRenda: natureza === 'entrada' ? (regraRenda?.grupo ?? rendaDaCategoria(t.categoria) ?? SEM_CATEGORIA_RENDA) : null,
    rendaPorRegra: Boolean(regraRenda),
  }
}
