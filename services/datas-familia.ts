import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { validarData, type DataDaFamilia } from '@/lib/familia/datas'
import type { MembroGestao } from '@/lib/familia/gestao'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { ContextoGestao } from './familia-gestao'
import type { RespostaAcao } from './personalizacao'

// Datas da família (docs/passagem-datas-da-familia.md): o aniversário da própria pessoa, o do filho (informado por um adulto
// autorizado a gerir a família) e o aniversário de casamento da casa. Só regras e conferências; o banco fica atrás das interfaces.
// Entrada da tela: `{ dia, mes, ano }` (texto ou número; ano vazio = sem ano) ou `null` para tirar a data.

export type EntradaDeData = { dia: unknown; mes: unknown; ano?: unknown } | null

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SEM_PERMISSAO: RespostaAcao = { ok: false, erro: 'Só um adulto autorizado a gerir a família pode fazer isso.' }
const FALHA: RespostaAcao = { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Conferida = { ok: true; data: DataDaFamilia | null } | { ok: false; erro: string }

// null = tirar a data; objeto = precisa ser uma data de verdade (e nunca no futuro).
function conferir(entrada: unknown, hoje: string): Conferida {
  if (entrada === null) return { ok: true, data: null }
  if (typeof entrada !== 'object' || Array.isArray(entrada)) return { ok: false, erro: 'Não entendi a data. Tente de novo.' }
  const e = entrada as { dia?: unknown; mes?: unknown; ano?: unknown }
  const r = validarData({ dia: e.dia, mes: e.mes, ano: e.ano }, hoje)
  return r.ok ? { ok: true, data: r.data } : r
}

// ---- a própria pessoa ----

export interface MinhaDataRepo {
  // O papel da pessoa na família; null = não deu para saber (tratado como adulto: o banco é quem barra de verdade).
  papel(): Promise<PapelQuadro | null>
  // Grava (ou tira, com null) a data na linha da própria pessoa. false = ela ainda não escolheu o nome (não tem perfil).
  gravar(data: DataDaFamilia | null): Promise<boolean>
}

export async function salvarMinhaData(repo: MinhaDataRepo, entrada: unknown, hoje: string): Promise<RespostaAcao> {
  const c = conferir(entrada, hoje)
  if (!c.ok) return c
  try {
    const papel = await repo.papel()
    // Filho e tablet não cadastram a própria data: quem informa a do filho é um adulto autorizado.
    if (papel === 'filho' || papel === 'quadro') return { ok: false, erro: 'Um adulto da família informa essa data para você.' }
    if (!(await repo.gravar(c.data))) return { ok: false, erro: 'Escolha o seu nome antes de informar o aniversário.' }
    return { ok: true }
  } catch (err) {
    console.error('falha ao salvar o aniversário:', err instanceof Error ? err.message : 'erro desconhecido')
    return FALHA
  }
}

// ---- gestão da família: filho e casamento ----

export interface DatasGestaoRepo {
  aberto(): boolean
  contexto(): Promise<ContextoGestao | null>
  membros(casaId: string): Promise<MembroGestao[]>
  // Grava (ou tira) a data de uma pessoa. false = ela não tem perfil.
  gravarDataDaPessoa(userId: string, data: DataDaFamilia | null): Promise<boolean>
  gravarCasamento(casaId: string, ator: string, data: DataDaFamilia | null): Promise<void>
  // O que o banco devolve a quem lê (o ano só chega para adulto): userId -> data.
  datasDosMembros(casaId: string): Promise<Record<string, DataDaFamilia>>
  casamento(casaId: string): Promise<DataDaFamilia | null>
}

type Autorizado = { ok: true; ctx: ContextoGestao }

async function autorizar(r: DatasGestaoRepo): Promise<Autorizado | RespostaAcao> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto' || !ctx.podeGerir) return SEM_PERMISSAO
  return { ok: true, ctx }
}
const recusado = (a: Autorizado | RespostaAcao): a is RespostaAcao => !('ctx' in a)

export async function salvarDataDoFilho(r: DatasGestaoRepo, e: { filhoId: unknown; data: unknown }, hoje: string): Promise<RespostaAcao> {
  const c = conferir(e.data, hoje)
  if (!c.ok) return c
  if (typeof e.filhoId !== 'string' || !ID.test(e.filhoId)) return { ok: false, erro: 'Escolha um filho.' }
  try {
    const a = await autorizar(r)
    if (recusado(a)) return a
    const alvo = (await r.membros(a.ctx.casaId)).find((m) => m.userId === e.filhoId)
    if (!alvo || alvo.papel !== 'filho') return { ok: false, erro: 'Só dá para informar a data de um filho da família.' }
    if (!(await r.gravarDataDaPessoa(alvo.userId, c.data))) return { ok: false, erro: 'Esse filho ainda não tem perfil. Tente de novo mais tarde.' }
    return { ok: true }
  } catch (err) {
    console.error('falha ao salvar o aniversário do filho:', err instanceof Error ? err.message : 'erro desconhecido')
    return FALHA
  }
}

export async function salvarCasamento(r: DatasGestaoRepo, usuarioId: string, entrada: unknown, hoje: string): Promise<RespostaAcao> {
  const c = conferir(entrada, hoje)
  if (!c.ok) return c
  try {
    const a = await autorizar(r)
    if (recusado(a)) return a
    await r.gravarCasamento(a.ctx.casaId, usuarioId, c.data)
    return { ok: true }
  } catch (err) {
    console.error('falha ao salvar o aniversário de casamento:', err instanceof Error ? err.message : 'erro desconhecido')
    return FALHA
  }
}

export type DatasDaGestao = { porPessoa: Record<string, DataDaFamilia>; casamento: DataDaFamilia | null }

// Para a tela de gestão. Nunca derruba a página: sem o recurso no banco ou com erro de leitura, mostra "sem data".
export async function lerDatasDaGestao(r: DatasGestaoRepo, casaId: string): Promise<DatasDaGestao> {
  const [porPessoa, casamento] = await Promise.all([r.datasDosMembros(casaId).catch(() => ({}) as Record<string, DataDaFamilia>), r.casamento(casaId).catch(() => null)])
  return { porPessoa, casamento }
}
