// Mover uma conta ou cartão entre o espaço Meu e o da Família. Regras puras: quem faz as consultas entra pelo `repo`.
// O que acompanha a conta, o que se desfaz e o que se copia está descrito na função do banco `mover_conta_de_espaco`.
import type { CasaVisivel } from '@/lib/espaco/espaco'

export type DestinoMover = 'meu' | 'familia'

export type PreviaMover = {
  movimentacoes: number
  tagsDesfeitas: number
  gastosProjetoDesfeitos: number
  pagamentosDesligados: number
  regrasCopiadas: number
  categoriasCopiadas: number
}

export type RespostaMover = { ok: true; previa: PreviaMover; executado: boolean } | { ok: false; erro: string }

export interface MoverEspacoRepo {
  // Só as casas da própria pessoa (login com segundo fator).
  listarCasas(): Promise<CasaVisivel[]>
  casaDaConta(contaId: string): Promise<string | null>
  // Chama a função do banco com a chave de serviço. Erros "LEV: ..." voltam como `erro`.
  chamar(contaId: string, destinoCasaId: string, executar: boolean): Promise<{ ok: true; dados: Record<string, unknown> } | { ok: false; erro: string }>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FALHA_GERAL = 'Não foi possível mover agora. Tente de novo em instantes.'

function numero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function lerPrevia(d: Record<string, unknown>): PreviaMover {
  return {
    movimentacoes: numero(d.movimentacoes),
    tagsDesfeitas: numero(d.tags_desfeitas),
    gastosProjetoDesfeitos: numero(d.gastos_projeto_desfeitos),
    pagamentosDesligados: numero(d.pagamentos_desligados),
    regrasCopiadas: numero(d.regras_copiadas),
    categoriasCopiadas: numero(d.categorias_copiadas),
  }
}

// Texto curto, em português, do que vai acontecer — o que a pessoa lê antes de confirmar.
export function resumoDaPrevia(p: PreviaMover): string[] {
  const linhas = [`${p.movimentacoes} ${p.movimentacoes === 1 ? 'movimentação vai' : 'movimentações vão'} junto com a conta.`]
  if (p.tagsDesfeitas > 0) linhas.push(`${p.tagsDesfeitas} ${p.tagsDesfeitas === 1 ? 'marca (tag) será tirada' : 'marcas (tags) serão tiradas'} das compras.`)
  if (p.gastosProjetoDesfeitos > 0) linhas.push(`${p.gastosProjetoDesfeitos} ${p.gastosProjetoDesfeitos === 1 ? 'gasto sai' : 'gastos saem'} dos projetos.`)
  if (p.pagamentosDesligados > 0) linhas.push(`${p.pagamentosDesligados} ${p.pagamentosDesligados === 1 ? 'pagamento de fatura perde' : 'pagamentos de fatura perdem'} a ligação com o cartão.`)
  const copias = p.categoriasCopiadas + p.regrasCopiadas
  if (copias > 0) linhas.push('As categorias e regras da família que faltam no destino serão copiadas.')
  return linhas
}

async function mover(repo: MoverEspacoRepo, e: { contaId: unknown; destino: unknown }, executar: boolean): Promise<RespostaMover> {
  if (typeof e.contaId !== 'string' || !UUID.test(e.contaId)) return { ok: false, erro: 'Conta inválida.' }
  if (e.destino !== 'meu' && e.destino !== 'familia') return { ok: false, erro: 'Escolha para onde mover: Meu ou Família.' }
  try {
    const casas = await repo.listarCasas()
    const destino = e.destino === 'meu' ? casas.find((c) => c.tipo === 'pessoal') : casas.find((c) => c.tipo === 'familia')
    if (!destino) return { ok: false, erro: 'Não encontrei esse espaço para a sua conta.' }
    const origem = await repo.casaDaConta(e.contaId)
    // Conta de outra pessoa (ou inexistente) aparece igual: ninguém descobre o que não é seu.
    if (!origem || !casas.some((c) => c.id === origem)) return { ok: false, erro: 'Conta não encontrada.' }
    const r = await repo.chamar(e.contaId, destino.id, executar)
    if (!r.ok) return r
    return { ok: true, previa: lerPrevia(r.dados), executado: executar }
  } catch (erro) {
    console.error('falha ao mover a conta:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_GERAL }
  }
}

export const previaMoverConta = (repo: MoverEspacoRepo, e: { contaId: unknown; destino: unknown }) => mover(repo, e, false)
export const moverConta = (repo: MoverEspacoRepo, e: { contaId: unknown; destino: unknown }) => mover(repo, e, true)
