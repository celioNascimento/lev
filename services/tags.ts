import type { RespostaAcao } from './personalizacao'

// Tags nos gastos (ex.: "Viagem Gramado"). Criar, ajustar, apagar e marcar compras. Nada aqui altera o que veio do banco.

export type DadosTag = { nome: string; foraDaMedia: boolean; inicio: string | null; fim: string | null }

export type TagsRepo = {
  obterCasaId(): Promise<string | null>
  // A pessoa enxerga esta tag? (RLS) Serve para recusar ids que não são dela.
  tagVisivel(tagId: string): Promise<boolean>
  // Quantas destas movimentações a pessoa enxerga (RLS).
  contarTransacoesVisiveis(ids: string[]): Promise<number>
  criar(casaId: string, dados: DadosTag): Promise<{ id: string } | 'nome_repetido'>
  atualizar(tagId: string, dados: DadosTag): Promise<'ok' | 'nome_repetido'>
  apagar(tagId: string): Promise<void>
  marcar(casaId: string, tagId: string, transacaoIds: string[]): Promise<void>
  desmarcar(tagId: string, transacaoIds: string[]): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DIA = /^\d{4}-\d{2}-\d{2}$/
const MAX_IDS = 300
const MAX_NOME = 40

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar a tag:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

const diaValido = (d: string) => DIA.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d

function validarDados(e: { nome: unknown; foraDaMedia?: unknown; inicio?: unknown; fim?: unknown }): { ok: true; dados: DadosTag } | { ok: false; erro: string } {
  const nome = typeof e.nome === 'string' ? e.nome.replace(/\s+/g, ' ').trim() : ''
  if (nome === '') return { ok: false, erro: 'Escreva o nome da tag.' }
  if (nome.length > MAX_NOME) return { ok: false, erro: `Use até ${MAX_NOME} letras no nome da tag.` }
  const vazio = (v: unknown) => v === undefined || v === null || v === ''
  const inicio = vazio(e.inicio) ? null : e.inicio
  const fim = vazio(e.fim) ? null : e.fim
  if ((inicio === null) !== (fim === null)) return { ok: false, erro: 'Informe o primeiro e o último dia do período, ou deixe os dois vazios.' }
  if (inicio !== null && fim !== null) {
    if (typeof inicio !== 'string' || typeof fim !== 'string' || !diaValido(inicio) || !diaValido(fim)) return { ok: false, erro: 'Use datas válidas no período.' }
    if (fim < inicio) return { ok: false, erro: 'O último dia não pode ser antes do primeiro.' }
  }
  return { ok: true, dados: { nome, foraDaMedia: e.foraDaMedia === true, inicio: inicio as string | null, fim: fim as string | null } }
}

function idsValidos(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_IDS) return null
  if (!v.every((x) => typeof x === 'string' && ID.test(x))) return null
  return [...new Set(v as string[])]
}

const REPETIDO: RespostaAcao = { ok: false, erro: 'Você já tem uma tag com esse nome.' }

export function criarTag(repo: TagsRepo, e: { nome: unknown; foraDaMedia?: unknown; inicio?: unknown; fim?: unknown }): Promise<RespostaAcao & { id?: string }> {
  return tentar(async () => {
    const v = validarDados(e)
    if (!v.ok) return v
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const r = await repo.criar(casaId, v.dados)
    if (r === 'nome_repetido') return REPETIDO
    return { ok: true, id: r.id } as RespostaAcao
  })
}

export function atualizarTag(repo: TagsRepo, e: { tagId: unknown; nome: unknown; foraDaMedia?: unknown; inicio?: unknown; fim?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.tagId !== 'string' || !ID.test(e.tagId)) return { ok: false, erro: 'Tag não encontrada.' }
    const v = validarDados(e)
    if (!v.ok) return v
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.tagVisivel(e.tagId))) return { ok: false, erro: 'Tag não encontrada.' }
    return (await repo.atualizar(e.tagId, v.dados)) === 'nome_repetido' ? REPETIDO : { ok: true }
  })
}

// Apaga a tag e só as marcas dela: as compras continuam onde estavam.
export function apagarTag(repo: TagsRepo, e: { tagId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.tagId !== 'string' || !ID.test(e.tagId)) return { ok: false, erro: 'Tag não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.tagVisivel(e.tagId))) return { ok: false, erro: 'Tag não encontrada.' }
    await repo.apagar(e.tagId)
    return { ok: true }
  })
}

export function marcarComTag(repo: TagsRepo, e: { tagId: unknown; transacaoIds: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const ids = idsValidos(e.transacaoIds)
    if (typeof e.tagId !== 'string' || !ID.test(e.tagId) || !ids) return { ok: false, erro: 'Compra ou tag não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.tagVisivel(e.tagId)) || (await repo.contarTransacoesVisiveis(ids)) !== ids.length) return { ok: false, erro: 'Compra ou tag não encontrada.' }
    await repo.marcar(casaId, e.tagId, ids)
    return { ok: true, afetadas: ids.length }
  })
}

export function tirarDaTag(repo: TagsRepo, e: { tagId: unknown; transacaoIds: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const ids = idsValidos(e.transacaoIds)
    if (typeof e.tagId !== 'string' || !ID.test(e.tagId) || !ids) return { ok: false, erro: 'Compra ou tag não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.tagVisivel(e.tagId))) return { ok: false, erro: 'Compra ou tag não encontrada.' }
    await repo.desmarcar(e.tagId, ids)
    return { ok: true, afetadas: ids.length }
  })
}
