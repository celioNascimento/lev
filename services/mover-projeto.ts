// Mover um projeto entre o espaço Meu e o da Família. Regras puras: quem faz as consultas entra pelo `repo`.
// O que acompanha o projeto e o que se desfaz está descrito na função do banco `mover_projeto_de_espaco`.
import type { CasaVisivel } from '@/lib/espaco/espaco'
import { formatarReais } from '@/lib/financas/formatar'
import type { DestinoMover } from './mover-espaco'

export type PreviaMoverProjeto = {
  itens: number
  previstos: number
  notas: number
  links: number
  gastosDesfeitos: number
}

export type RespostaMoverProjeto = { ok: true; previa: PreviaMoverProjeto; executado: boolean } | { ok: false; erro: string }

export interface MoverProjetoRepo {
  // Só as casas da própria pessoa (login com segundo fator).
  listarCasas(): Promise<CasaVisivel[]>
  casaDoProjeto(projetoId: string): Promise<string | null>
  // Chama a função do banco com a chave de serviço. Erros "LEV: ..." voltam como `erro`.
  chamar(projetoId: string, destinoCasaId: string, executar: boolean): Promise<{ ok: true; dados: Record<string, unknown> } | { ok: false; erro: string }>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FALHA_GERAL = 'Não foi possível mover agora. Tente de novo em instantes.'

function numero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function lerPreviaProjeto(d: Record<string, unknown>): PreviaMoverProjeto {
  return {
    itens: numero(d.itens),
    previstos: numero(d.previstos),
    notas: numero(d.notas),
    links: numero(d.links),
    gastosDesfeitos: numero(d.gastos_desfeitos),
  }
}

// Texto curto, em português, do que vai acontecer — o que a pessoa lê antes de confirmar.
// `gastoTotal` é só para mostrar (quanto o projeto já gastou na tela); quem decide o que muda é o banco.
export function resumoDaPreviaProjeto(p: PreviaMoverProjeto, gastoTotal?: number): string[] {
  const linhas = [`${p.itens} ${p.itens === 1 ? 'item vai' : 'itens vão'} junto, com o previsto de cada mês, as notas e os links.`]
  if (p.gastosDesfeitos > 0) {
    const quanto = gastoTotal && gastoTotal > 0 ? ` (o projeto mostra ${formatarReais(gastoTotal)} gastos)` : ''
    linhas.push(
      `${p.gastosDesfeitos} ${p.gastosDesfeitos === 1 ? 'gasto real ligado' : 'gastos reais ligados'} ao projeto ${p.gastosDesfeitos === 1 ? 'será desfeito' : 'serão desfeitos'}${quanto}: as compras ficam onde estão, mas deixam de contar no projeto.`,
    )
  }
  return linhas
}

async function mover(repo: MoverProjetoRepo, e: { projetoId: unknown; destino: unknown }, executar: boolean): Promise<RespostaMoverProjeto> {
  if (typeof e.projetoId !== 'string' || !UUID.test(e.projetoId)) return { ok: false, erro: 'Projeto inválido.' }
  if (e.destino !== 'meu' && e.destino !== 'familia') return { ok: false, erro: 'Escolha para onde mover: Meu ou Família.' }
  try {
    const casas = await repo.listarCasas()
    const destino = e.destino === 'meu' ? casas.find((c) => c.tipo === 'pessoal') : casas.find((c) => c.tipo === 'familia')
    if (!destino) return { ok: false, erro: 'Não encontrei esse espaço para a sua conta.' }
    const origem = await repo.casaDoProjeto(e.projetoId)
    // Projeto de outra pessoa (ou inexistente) aparece igual: ninguém descobre o que não é seu.
    if (!origem || !casas.some((c) => c.id === origem)) return { ok: false, erro: 'Projeto não encontrado.' }
    const r = await repo.chamar(e.projetoId, destino.id, executar)
    if (!r.ok) return r
    return { ok: true, previa: lerPreviaProjeto(r.dados), executado: executar }
  } catch (erro) {
    console.error('falha ao mover o projeto:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_GERAL }
  }
}

export const previaMoverProjeto = (repo: MoverProjetoRepo, e: { projetoId: unknown; destino: unknown }) => mover(repo, e, false)
export const moverProjeto = (repo: MoverProjetoRepo, e: { projetoId: unknown; destino: unknown }) => mover(repo, e, true)

// Para a tela: o espaço onde o projeto está e o outro, para onde ele pode ir.
export function destinoDoProjeto(espaco: DestinoMover): DestinoMover {
  return espaco === 'meu' ? 'familia' : 'meu'
}
