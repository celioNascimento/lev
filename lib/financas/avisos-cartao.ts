import { contextoDoCartao } from './cartao-contexto'
import { faturaDoCartao, limiteDoCartao, valorDaFatura } from './cartao-fatura'
import { faturasParaConfirmar } from './confirmar-fatura'
import type { ConfigFatura } from './fatura'
import { formatarReais } from './formatar'
import type { TransacaoBruta } from './tipos'
import { somarDias } from '@/lib/quadro/agenda'
import type { Aviso } from './contas-a-pagar-push'

// Regras puras dos avisos de cartão e fatura no celular (docs/passagem-avisos-cartao-orcamento.md, PR 2).
// Sem banco, sem rede e sem relógio: quem chama diz que dia é. Decisões do Célio (13/12):
//  - fatura vence amanhã e hoje: aviso separado, às 8h; fatura paga nunca avisa;
//  - fatura fechou sem o total do app: aviso separado, às 8h do dia do fechamento, uma vez só;
//  - limite do cartão em 80% ou mais, e fatura que não confere: no resumo das 8h, uma vez por fatura;
//  - conferência pendente: no resumo das 8h, só quando o total de pendências aumenta.
// O texto só leva valor quando quem chama diz que a pessoa quer (adulto com "Mostrar valores" ligado).

export const LIMITE_ALTO = 0.8
export const URL_DO_AVISO_DE_CARTAO = '/contas/cartao'
export const URL_DA_CONFERENCIA = '/contas/conferencia'
// As chaves de "já avisei" deste grupo ficam guardadas por mais tempo que as outras (7 dias): "uma vez por fatura" tem de valer a fatura toda.
export const PREFIXO_DAS_CHAVES_DE_CARTAO = 'cartao:'
export const DIAS_DE_GUARDA_DAS_CHAVES_DE_CARTAO = 120

export type CartaoDaCasa = {
  id: string
  nome: string
  faturaAtual: number
  limite: number | null
  limiteDisponivel: number | null
  fechamento: string | null
  vencimento: string | null
}

export type EntradaDaCasa = {
  hoje: string // AAAA-MM-DD
  cartoes: CartaoDaCasa[]
  casa: ConfigFatura | null
  porCartao: Record<string, ConfigFatura>
  faturas: { contaId: string; mes: string; total: number; fechamento: string | null; vencimento: string | null }[]
  pagas: { contaId: string; mes: string }[]
  transacoes: TransacaoBruta[]
}

export type TipoDeEventoDeCartao = 'vence_amanha' | 'vence_hoje' | 'fechou' | 'limite' | 'nao_confere'

// `valor` = valor da fatura (vence) ou quanto a conta do Levia difere do app (não confere; positivo = faltam compras no Levia).
export type EventoDeCartao = {
  tipo: TipoDeEventoDeCartao
  chave: string
  cartaoId: string
  nome: string
  valor: number | null
  percentual: number | null
}

const centavos = (n: number) => Math.round(n * 100) / 100

// O que merece aviso hoje, cartão por cartão. Uma fatura por cartão: a que vence no próximo vencimento (a mesma que as telas abrem).
export function eventosDeCartao(e: EntradaDaCasa): EventoDeCartao[] {
  const eventos: EventoDeCartao[] = []
  for (const c of e.cartoes) {
    const doCartao = e.faturas.filter((f) => f.contaId === c.id)
    const { config, aberta: mes } = contextoDoCartao({ cartao: c, casa: e.casa, porCartao: e.porCartao[c.id], faturas: doCartao, hojeDia: e.hoje, mesPedido: null })
    const digitada = doCartao.find((f) => f.mes === mes) ?? null
    const pagaManual = e.pagas.some((p) => p.contaId === c.id && p.mes === mes)
    const conferencia = faturaDoCartao({ transacoes: e.transacoes, cartaoId: c.id, totalCartoes: e.cartoes.length, mes, hoje: e.hoje, config, digitada, pagaManual })
    const nome = c.nome
    const base = { cartaoId: c.id, nome, percentual: null }

    // Vence amanhã / hoje (fatura paga nunca avisa; fatura sem nada a pagar também não).
    const valor = centavos(valorDaFatura(conferencia, c.faturaAtual).valor)
    if (conferencia.status !== 'paga' && valor > 0) {
      if (conferencia.vencimento === e.hoje) eventos.push({ ...base, tipo: 'vence_hoje', chave: `cartao:vence:${c.id}:${mes}:hoje`, valor })
      else if (conferencia.vencimento === somarDias(e.hoje, 1)) eventos.push({ ...base, tipo: 'vence_amanha', chave: `cartao:vence:${c.id}:${mes}:amanha`, valor })
    }

    // Fechou hoje sem o total do app (a mesma regra da marca na aba Cartão).
    const pendente = faturasParaConfirmar({ cartoes: [c], casa: e.casa, porCartao: e.porCartao, faturas: e.faturas, pagas: e.pagas, hoje: e.hoje })[0]
    if (pendente && pendente.fechamento === e.hoje) eventos.push({ ...base, tipo: 'fechou', chave: `cartao:fechou:${c.id}:${pendente.mes}`, valor: null })

    // Limite alto: sem limite cadastrado, não avisa.
    const limite = limiteDoCartao(c)
    if (limite && limite.usado / limite.limite >= LIMITE_ALTO) {
      eventos.push({ ...base, tipo: 'limite', chave: `cartao:limite:${c.id}:${mes}`, valor: null, percentual: Math.round((limite.usado / limite.limite) * 100) })
    }

    // Fatura fechada, ainda não paga, com total digitado que difere do que o Levia leu.
    if (conferencia.status === 'fechada' && conferencia.diferenca !== null && (conferencia.situacao === 'falta' || conferencia.situacao === 'sobra')) {
      eventos.push({ ...base, tipo: 'nao_confere', chave: `cartao:naoconfere:${c.id}:${mes}`, valor: centavos(conferencia.diferenca) })
    }
  }
  return eventos
}

// ---- textos ----

const SEPARADOS: readonly TipoDeEventoDeCartao[] = ['vence_amanha', 'vence_hoje', 'fechou']

export const ehAvisoSeparado = (tipo: TipoDeEventoDeCartao): boolean => SEPARADOS.includes(tipo)

// Aviso próprio (fora do resumo): vence amanhã, vence hoje e fechou sem total.
export function avisoDeCartao(ev: EventoDeCartao, comValor: boolean): Aviso {
  const tag = `cartao-${ev.tipo}-${ev.cartaoId}`
  if (ev.tipo === 'fechou') {
    return { titulo: 'Fatura fechou', corpo: `${ev.nome}: digite o total do app para o Levia conferir.`, url: URL_DO_AVISO_DE_CARTAO, tag }
  }
  const quando = ev.tipo === 'vence_hoje' ? 'hoje' : 'amanhã'
  const valor = comValor && ev.valor !== null ? ` · ${formatarReais(ev.valor)}` : ''
  return { titulo: `Fatura vence ${quando}`, corpo: `${ev.nome}${valor}`, url: URL_DO_AVISO_DE_CARTAO, tag }
}

// Frase curta para o resumo das 8h: limite alto e fatura que não confere.
export function linhaDoResumo(ev: EventoDeCartao, comValor: boolean): string | null {
  if (ev.tipo === 'limite' && ev.percentual !== null) return `${ev.nome} em ${ev.percentual}% do limite`
  if (ev.tipo === 'nao_confere') {
    const diferenca = comValor && ev.valor !== null ? ` (${formatarReais(Math.abs(ev.valor))} de diferença)` : ''
    return `Fatura ${ev.nome} não confere${diferenca}`
  }
  return null
}

export const linhaDaConferencia = (quantidade: number): string => `Conferir lançamentos (${quantidade})`

// ---- conferência pendente: só quando aumenta ----

export const prefixoDaConferencia = (casaId: string): string => `cartao:conf:${casaId}:`
export const chaveDaConferencia = (casaId: string, quantidade: number): string => `${prefixoDaConferencia(casaId)}${quantidade}`

// A quantidade guardada na última chave (0 sem chave). Chave estranha vira 0: melhor avisar de novo do que ficar calado.
export function quantidadeGuardada(casaId: string, chaves: readonly string[]): number {
  const prefixo = prefixoDaConferencia(casaId)
  const numeros = chaves.flatMap((k) => (k.startsWith(prefixo) && /^\d+$/.test(k.slice(prefixo.length)) ? [Number(k.slice(prefixo.length))] : []))
  return numeros.length === 0 ? 0 : Math.max(...numeros)
}
