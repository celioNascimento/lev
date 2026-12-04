import { detectarParcela } from '@/lib/financas/cartao'
import { chaveParcela } from '@/lib/projetos/gastos'
import type { MembroDaCasa } from '@/lib/financas/ocultar'
import { diaDeHoje } from '@/lib/financas/periodo'
import type { RespostaAcao } from './personalizacao'

// Presente oculto: esconder UM lançamento da Família de um membro (ou da casa toda) até uma data, e mostrar de novo.
// A regra de verdade fica no banco (função `ocultar_lancamento`, tudo-ou-nada); aqui se confere o que dá para conferir antes.

export type LancamentoParaOcultar = {
  casaId: string
  // Só lançamento da Família se oculta (em "Meu" só a própria pessoa vê).
  casaTipo: 'familia' | 'pessoal'
  descricao: string
  contaId: string
  parcela: { atual: number; total: number } | null
}

export type OcultacaoSalva = {
  // Data (AAAA-MM-DD) em que o lançamento reaparece, às 00:00 (Brasília).
  ate: string
  casaToda: boolean
  // Quem não vê, quando não é a casa toda (ids dos logins).
  usuarios: string[]
}

export interface OcultacoesRepo {
  // Movimentação visível para a pessoa (RLS); quem não enxerga (por exemplo, quem está oculto) recebe null.
  lancamento(id: string): Promise<LancamentoParaOcultar | null>
  // Grava (ou altera) a ocultação inteira de uma vez. `chave` é a da compra parcelada no formato do app. Erros de regra voltam em `erro`.
  ocultar(dados: { transacaoId: string; casaToda: boolean; usuarios: string[]; ate: string; chave: string | null }): Promise<{ ok: true } | { ok: false; erro: string }>
  // Tira a ocultação (só quem ocultou). Erros de regra voltam em `erro`.
  mostrar(transacaoId: string): Promise<{ ok: true } | { ok: false; erro: string }>
  // A ocultação que a própria pessoa fez neste lançamento, ainda valendo, ou null (quem não a fez nunca a enxerga).
  ocultacaoDe(transacaoId: string): Promise<OcultacaoSalva | null>
  // As OUTRAS pessoas da casa (sem quem está logado), com o nome. Ninguém se esconde de si mesmo.
  membros(casaId: string): Promise<MembroDaCasa[]>
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DIA = /^\d{4}-\d{2}-\d{2}$/

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao ocultar o lançamento:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// AAAA-MM-DD válido no calendário (rejeita 2026-02-30).
function diaValido(d: string): boolean {
  if (!DIA.test(d)) return false
  const [a, m, dia] = d.split('-').map(Number)
  const x = new Date(Date.UTC(a, m - 1, dia))
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === dia
}

const somarDias = (d: string, n: number) => {
  const [a, m, dia] = d.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, dia + n)).toISOString().slice(0, 10)
}

export type EntradaOcultacao = { transacaoId: unknown; casaToda?: unknown; usuarios?: unknown; ate?: unknown }

export function ocultarLancamento(repo: OcultacoesRepo, e: EntradaOcultacao, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    if (typeof e.ate !== 'string' || !diaValido(e.ate)) return { ok: false, erro: 'Escolha a data em que o lançamento volta a aparecer.' }
    // Volta a aparecer às 00:00 do dia escolhido: precisa ser de amanhã em diante, até 1 ano.
    if (e.ate <= hoje || e.ate > somarDias(hoje, 365)) return { ok: false, erro: 'Escolha uma data futura (até 1 ano) para o lançamento reaparecer.' }
    const casaToda = e.casaToda === true
    const lista = Array.isArray(e.usuarios) ? e.usuarios : []
    if (lista.some((u) => typeof u !== 'string' || !ID.test(u))) return { ok: false, erro: 'Escolha de quem ocultar.' }
    const usuarios = [...new Set(lista as string[])]
    if (!casaToda && usuarios.length === 0) return { ok: false, erro: 'Escolha de quem ocultar (um membro ou a casa toda).' }

    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }
    // Compra parcelada: a ocultação vale para a série; a chave do app deixa o banco recusar se a série já tem divisão ou projeto próprios.
    const chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela ?? detectarParcela(t.descricao), contaId: t.contaId })
    return repo.ocultar({ transacaoId: e.transacaoId, casaToda, usuarios: casaToda ? [] : usuarios, ate: e.ate, chave })
  })
}

// Mostra de novo agora (só quem ocultou consegue).
export function mostrarLancamento(repo: OcultacoesRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }
    return repo.mostrar(e.transacaoId)
  })
}

export type RespostaOcultacao = { ok: true; dados: OcultacaoSalva | null } | { ok: false; erro: string }

// O que a folha precisa para abrir: a ocultação que a pessoa fez neste lançamento (ou null).
export async function lerOcultacao(repo: OcultacoesRepo, e: { transacaoId: unknown }): Promise<RespostaOcultacao> {
  try {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    return { ok: true, dados: await repo.ocultacaoDe(e.transacaoId) }
  } catch (err) {
    console.error('falha ao ler a ocultação:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível abrir agora. Tente de novo em instantes.' }
  }
}

export type DadosParaOcultar = {
  // Dia de hoje (AAAA-MM-DD, Brasília), do servidor: a folha não lê o relógio.
  hoje: string
  // As outras pessoas da casa, para escolher de quem esconder.
  membros: MembroDaCasa[]
  // Total de parcelas quando é compra parcelada (a ocultação vale para a série inteira), senão null.
  parcelas: number | null
  // A ocultação que a própria pessoa já fez neste lançamento (para Alterar / Mostrar agora), ou null.
  atual: OcultacaoSalva | null
}

export type RespostaAbrirOcultacao = { ok: true; dados: DadosParaOcultar } | { ok: false; erro: string }

// Tudo o que a folha "Ocultar por um tempo" precisa para abrir. Lançamento fora da Família não abre (o banco também recusa).
export async function abrirOcultacao(repo: OcultacoesRepo, e: { transacaoId: unknown }, hoje: string = diaDeHoje()): Promise<RespostaAbrirOcultacao> {
  try {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }
    if (t.casaTipo !== 'familia') return { ok: false, erro: 'Só dá para ocultar lançamentos da Família.' }
    const [membros, atual] = await Promise.all([repo.membros(t.casaId), repo.ocultacaoDe(e.transacaoId)])
    const parcela = t.parcela ?? detectarParcela(t.descricao)
    return { ok: true, dados: { hoje, membros, parcelas: parcela ? parcela.total : null, atual } }
  } catch (err) {
    console.error('falha ao abrir a ocultação:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível abrir agora. Tente de novo em instantes.' }
  }
}
