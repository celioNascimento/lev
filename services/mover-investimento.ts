// Mover um investimento (uma aplicação) entre o espaço Meu e o da Família. Regras puras: quem faz as consultas entra pelo `repo`.
// O histórico diário e a categoria vão junto; nada se desfaz. Está descrito na função do banco `mover_investimento_de_espaco`.
import type { CasaVisivel } from '@/lib/espaco/espaco'

export type PreviaMoverInvestimento = { diasHistorico: number; categorias: number }

export type RespostaMoverInvestimento = { ok: true; previa: PreviaMoverInvestimento; executado: boolean } | { ok: false; erro: string }

export interface MoverInvestimentoRepo {
  // Só as casas da própria pessoa (login com segundo fator).
  listarCasas(): Promise<CasaVisivel[]>
  casaDoInvestimento(investimentoId: string): Promise<string | null>
  // Chama a função do banco com a chave de serviço. Erros "LEV: ..." voltam como `erro`.
  chamar(investimentoId: string, destinoCasaId: string, executar: boolean): Promise<{ ok: true; dados: Record<string, unknown> } | { ok: false; erro: string }>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FALHA_GERAL = 'Não foi possível mover agora. Tente de novo em instantes.'

function numero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function lerPreviaInvestimento(d: Record<string, unknown>): PreviaMoverInvestimento {
  return { diasHistorico: numero(d.dias_historico), categorias: numero(d.categorias) }
}

// Texto curto, em português, do que vai acontecer — o que a pessoa lê antes de confirmar.
export function resumoDaPreviaInvestimento(p: PreviaMoverInvestimento): string[] {
  const linhas = [
    p.diasHistorico > 0
      ? `${p.diasHistorico} ${p.diasHistorico === 1 ? 'dia de histórico vai' : 'dias de histórico vão'} junto.`
      : 'Ainda não há histórico para levar.',
  ]
  if (p.categorias > 0) linhas.push('A categoria que você deu a esta aplicação também vai junto.')
  linhas.push('Nada é desfeito: só muda o espaço.')
  return linhas
}

async function mover(repo: MoverInvestimentoRepo, e: { investimentoId: unknown; destino: unknown }, executar: boolean): Promise<RespostaMoverInvestimento> {
  if (typeof e.investimentoId !== 'string' || !UUID.test(e.investimentoId)) return { ok: false, erro: 'Investimento inválido.' }
  if (e.destino !== 'meu' && e.destino !== 'familia') return { ok: false, erro: 'Escolha para onde mover: Meu ou Família.' }
  try {
    const casas = await repo.listarCasas()
    const destino = e.destino === 'meu' ? casas.find((c) => c.tipo === 'pessoal') : casas.find((c) => c.tipo === 'familia')
    if (!destino) return { ok: false, erro: 'Não encontrei esse espaço para a sua conta.' }
    const origem = await repo.casaDoInvestimento(e.investimentoId)
    // Investimento de outra pessoa (ou inexistente) aparece igual: ninguém descobre o que não é seu.
    if (!origem || !casas.some((c) => c.id === origem)) return { ok: false, erro: 'Investimento não encontrado.' }
    const r = await repo.chamar(e.investimentoId, destino.id, executar)
    if (!r.ok) return r
    return { ok: true, previa: lerPreviaInvestimento(r.dados), executado: executar }
  } catch (erro) {
    console.error('falha ao mover o investimento:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_GERAL }
  }
}

export const previaMoverInvestimento = (repo: MoverInvestimentoRepo, e: { investimentoId: unknown; destino: unknown }) => mover(repo, e, false)
export const moverInvestimento = (repo: MoverInvestimentoRepo, e: { investimentoId: unknown; destino: unknown }) => mover(repo, e, true)
