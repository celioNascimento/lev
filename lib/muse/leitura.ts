// A "Leitura do Muse" (docs/passagem-analises-solucoes.md, PR 2): o Muse lê os fatos pelas rotas de leitura, raciocina e DEVOLVE ao Levia até 5 achados
// (título, causa, o que fazer, tela, urgência). Só regras puras, sem banco e sem rede. Falha fechada: qualquer coisa fora do formato é recusada inteira.
// Decisões do Célio (14/12): só o dono da chave vê; texto puro (sem link); tela só de uma lista fixa; aparece direto, com selo "via Muse" e o aviso de que o Levia
// não conferiu; só a mais recente, por 7 dias; aviso curto no celular, sem título nem valor.

import { INVISIVEIS } from './chave'

export const TELAS_DA_LEITURA = ['renda', 'cartao', 'mes', 'orcamentos', 'pagar', 'saude'] as const
export type TelaDaLeitura = (typeof TELAS_DA_LEITURA)[number]
export const CAMPOS_DO_ACHADO = ['titulo', 'causa', 'acao', 'tela', 'urgente'] as const
export const MAX_ACHADOS = 5
export const MAX_TITULO = 80
export const MAX_CAUSA = 280
export const MAX_ACAO = 200
export const VALIDADE_DA_LEITURA_DIAS = 7

export type Achado = { titulo: string; causa: string; acao: string; tela: TelaDaLeitura; urgente: boolean }

export const ERRO_LEITURA = 'Envie { "achados": [ ... ] } com 1 a 5 achados.'
export const ERRO_CAMPOS_DO_ACHADO = 'Cada achado aceita só titulo, causa, acao, tela e urgente.'
export const ERRO_TELA = `A tela deve ser uma destas: ${TELAS_DA_LEITURA.join(', ')}.`
export const ERRO_LINK = 'O texto não pode ter link nem endereço.'

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
// Link ou endereço de site: o texto do Muse nunca vira link clicável.
const TEM_LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|br|net|org|io|app|dev)\b)/i

function texto(v: unknown, nome: string, max: number, min = 1): Resultado<string> {
  if (typeof v !== 'string') return { ok: false, erro: `Informe ${nome} como texto.` }
  const limpo = v.replace(INVISIVEIS, ' ').replace(/\s+/g, ' ').trim()
  if (limpo.length < min || limpo.length > max) return { ok: false, erro: `${nome[0].toUpperCase()}${nome.slice(1)} deve ter de ${min} a ${max} letras.` }
  if (TEM_LINK.test(limpo)) return { ok: false, erro: ERRO_LINK }
  return { ok: true, valor: limpo }
}

export function validarLeitura(corpo: unknown): Resultado<Achado[]> {
  if (!ehObjeto(corpo) || Object.keys(corpo).some((k) => k !== 'achados')) return { ok: false, erro: ERRO_LEITURA }
  const lista = corpo.achados
  if (!Array.isArray(lista) || lista.length < 1 || lista.length > MAX_ACHADOS) return { ok: false, erro: ERRO_LEITURA }
  const saida: Achado[] = []
  for (const bruto of lista) {
    if (!ehObjeto(bruto)) return { ok: false, erro: ERRO_LEITURA }
    if (Object.keys(bruto).some((k) => !(CAMPOS_DO_ACHADO as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS_DO_ACHADO }
    const titulo = texto(bruto.titulo, 'o título', MAX_TITULO, 2)
    if (!titulo.ok) return titulo
    const causa = texto(bruto.causa, 'a causa', MAX_CAUSA)
    if (!causa.ok) return causa
    const acao = texto(bruto.acao, 'o que fazer', MAX_ACAO)
    if (!acao.ok) return acao
    if (typeof bruto.tela !== 'string' || !(TELAS_DA_LEITURA as readonly string[]).includes(bruto.tela)) return { ok: false, erro: ERRO_TELA }
    if (bruto.urgente !== undefined && typeof bruto.urgente !== 'boolean') return { ok: false, erro: 'urgente deve ser true ou false.' }
    saida.push({ titulo: titulo.valor, causa: causa.valor, acao: acao.valor, tela: bruto.tela as TelaDaLeitura, urgente: bruto.urgente === true })
  }
  return { ok: true, valor: saida }
}

// Para onde cada tela leva (a rota fica aqui, longe do que o Muse manda).
export const ROTA_DA_LEITURA: Record<TelaDaLeitura, string> = {
  renda: '/contas/renda',
  cartao: '/contas/cartao',
  mes: '/contas',
  orcamentos: '/contas/orcamentos',
  pagar: '/contas/pagar',
  saude: '/contas/saude',
}

// Lê o que o banco guardou (jsonb): item fora do formato é descartado, nunca mostrado.
export function achadosGuardados(valor: unknown): Achado[] {
  if (!Array.isArray(valor)) return []
  const r = validarLeitura({ achados: valor.slice(0, MAX_ACHADOS) })
  return r.ok ? r.valor : []
}

export const validadeDaLeitura = (agora: Date): Date => new Date(agora.getTime() + VALIDADE_DA_LEITURA_DIAS * 24 * 60 * 60 * 1000)

// "enviada hoje às 14h05", "enviada ontem às 09h10" ou "enviada em 12/12 às 09h10", no horário de São Paulo.
export function quandoFoiEnviada(enviadaEm: string, agora: Date): string {
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o }).format(d)
  const quando = new Date(enviadaEm)
  const dia = (d: Date) => fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const hora = fmt(quando, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', 'h')
  if (dia(quando) === dia(agora)) return `enviada hoje às ${hora}`
  if (dia(quando) === dia(new Date(agora.getTime() - 24 * 60 * 60 * 1000))) return `enviada ontem às ${hora}`
  return `enviada em ${fmt(quando, { day: '2-digit', month: '2-digit' })} às ${hora}`
}
