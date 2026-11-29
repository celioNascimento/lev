import type { RespostaAcao } from './personalizacao'

// Categoria que a pessoa dá às suas aplicações (ex.: "Reserva"). Nada aqui altera o que veio do banco.

export type CategoriaInvestimentoRepo = {
  obterCasaId(): Promise<string | null>
  // Quantas destas aplicações a pessoa enxerga (RLS): serve para recusar ids que não são dela.
  contarVisiveis(ids: string[]): Promise<number>
  gravar(casaId: string, ids: string[], categoria: string): Promise<void>
  apagar(ids: string[]): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_IDS = 100
const MAX_NOME = 40

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar a categoria do investimento:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

function idsValidos(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_IDS) return null
  if (!v.every((x) => typeof x === 'string' && ID.test(x))) return null
  return [...new Set(v as string[])]
}

export function definirCategoriaInvestimento(repo: CategoriaInvestimentoRepo, e: { investimentoIds: unknown; categoria: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const ids = idsValidos(e.investimentoIds)
    if (!ids) return { ok: false, erro: 'Investimento não encontrado.' }
    const nome = typeof e.categoria === 'string' ? e.categoria.trim().replace(/\s+/g, ' ') : ''
    if (nome === '') return { ok: false, erro: 'Escreva o nome da categoria.' }
    if (nome.length > MAX_NOME) return { ok: false, erro: `Use até ${MAX_NOME} letras no nome da categoria.` }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if ((await repo.contarVisiveis(ids)) !== ids.length) return { ok: false, erro: 'Investimento não encontrado.' }
    await repo.gravar(casaId, ids, nome)
    return { ok: true }
  })
}

export function tirarCategoriaInvestimento(repo: CategoriaInvestimentoRepo, e: { investimentoIds: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const ids = idsValidos(e.investimentoIds)
    if (!ids) return { ok: false, erro: 'Investimento não encontrado.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagar(ids)
    return { ok: true }
  })
}
