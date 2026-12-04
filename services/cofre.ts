import { FORMATO, type ParamsKdf, type PerfilCofre } from '@/lib/cofre/formato'
import type { RespostaAcao } from './personalizacao'

// Regras do cofre no servidor. O servidor NUNCA vê senha, chave aberta nem texto aberto: só recebe blocos cifrados (base64) e confere
// o FORMATO (tamanho, alfabeto, parâmetros do Argon2id). Quem decifra é o aparelho. Banco por trás da interface `CofreRepo`.

export type LinhaItemCofre = { id: string; casaId: string; iv: string; blob: string; versao: number; apagadoEm: string | null; atualizadoEm: string }

export interface CofreRepo {
  // A casa pessoal da pessoa (onde ficam os itens do "Meu cofre"). Nula se não tem, ou se o login não passou pelo 2º fator.
  casaPessoalId(): Promise<string | null>
  // undefined = a tabela ainda não existe neste banco (migration não aplicada); null = a pessoa ainda não criou o cofre.
  lerPerfil(): Promise<PerfilCofre | null | undefined>
  listarItens(casaId: string): Promise<LinhaItemCofre[]>
  criarPerfil(perfil: PerfilCofre): Promise<boolean>
  // Só troca se os envelopes de hoje ainda são os que o aparelho viu (impede que uma tela velha desfaça uma troca mais nova).
  trocarEnvelopes(esperado: { vkMestra: string; vkRecuperacao: string }, novo: Partial<Pick<PerfilCofre, 'kdf' | 'salt' | 'vkMestra' | 'vkRecuperacao'>>): Promise<boolean>
  criarItem(linha: { id: string; casaId: string; iv: string; blob: string }): Promise<boolean>
  atualizarItem(casaId: string, id: string, versaoEsperada: number, novo: { iv: string; blob: string }): Promise<boolean>
  definirApagado(casaId: string, id: string, quando: string | null): Promise<boolean>
  excluirItem(casaId: string, id: string): Promise<boolean>
  esvaziarLixeira(casaId: string): Promise<number>
}

const MSG_SEM_CASA = 'Não encontrei o seu espaço pessoal. Entre de novo (com o código do aplicativo) e tente outra vez.'
const MSG_FALHA = 'Não foi possível salvar agora. Tente de novo em instantes.'

const ehUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const ehB64 = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && /^[A-Za-z0-9+/]+={0,2}$/.test(v)
// "iv.texto cifrado", cada parte em base64.
const ehSelado = (v: unknown, max: number): v is string => {
  if (typeof v !== 'string' || v.length < 20 || v.length > max) return false
  const partes = v.split('.')
  return partes.length === 2 && partes.every((p) => /^[A-Za-z0-9+/]+={0,2}$/.test(p))
}
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

// Argon2id: o servidor não deixa gravar parâmetros fracos (OWASP: pelo menos 19 MiB e 2 voltas).
function kdfValido(v: unknown): v is ParamsKdf {
  const k = v as Record<string, unknown> | null
  return Boolean(k) && typeof k === 'object' && k!.alg === 'argon2id' && inteiro(k!.m, 19456, 262144) && inteiro(k!.t, 2, 10) && inteiro(k!.p, 1, 4)
}

function perfilValido(v: unknown): v is PerfilCofre {
  const p = v as Record<string, unknown> | null
  if (!p || typeof p !== 'object') return false
  return (
    p.formato === FORMATO &&
    kdfValido(p.kdf) &&
    ehB64(p.salt, 128) && String(p.salt).length >= 16 &&
    ehSelado(p.vkMestra, 4096) &&
    ehSelado(p.vkRecuperacao, 4096) &&
    ehB64(p.chavePublica, 4096) &&
    ehSelado(p.chavePrivadaEnv, 8192)
  )
}

export async function criarMeuCofre(repo: CofreRepo, perfil: unknown): Promise<RespostaAcao> {
  if (!perfilValido(perfil)) return { ok: false, erro: 'Os dados do cofre estão incompletos. Recarregue a tela e tente de novo.' }
  try {
    if (!(await repo.casaPessoalId())) return { ok: false, erro: MSG_SEM_CASA }
    const criado = await repo.criarPerfil({ formato: perfil.formato, kdf: perfil.kdf, salt: perfil.salt, vkMestra: perfil.vkMestra, vkRecuperacao: perfil.vkRecuperacao, chavePublica: perfil.chavePublica, chavePrivadaEnv: perfil.chavePrivadaEnv })
    return criado ? { ok: true } : { ok: false, erro: 'Você já tem um cofre. Recarregue a tela para abrir.' }
  } catch (err) {
    return falhou('criar o cofre', err)
  }
}

export type EntradaEnvelopes = {
  esperado: { vkMestra: string; vkRecuperacao: string }
  novo: { kdf?: ParamsKdf; salt?: string; vkMestra?: string; vkRecuperacao?: string }
}

// Troca da mestra (kdf + salt + vkMestra juntos) e/ou da chave de recuperação (vkRecuperacao).
export async function trocarEnvelopesDoCofre(repo: CofreRepo, e: unknown): Promise<RespostaAcao> {
  const entrada = e as Partial<EntradaEnvelopes> | null
  const esp = entrada?.esperado
  const novo = entrada?.novo
  if (!esp || !novo || !ehSelado(esp.vkMestra, 4096) || !ehSelado(esp.vkRecuperacao, 4096)) return { ok: false, erro: 'Pedido inválido. Recarregue a tela e tente de novo.' }
  const trocaMestra = novo.kdf !== undefined || novo.salt !== undefined || novo.vkMestra !== undefined
  if (trocaMestra && !(kdfValido(novo.kdf) && ehB64(novo.salt, 128) && String(novo.salt).length >= 16 && ehSelado(novo.vkMestra, 4096))) return { ok: false, erro: 'Pedido inválido. Recarregue a tela e tente de novo.' }
  if (novo.vkRecuperacao !== undefined && !ehSelado(novo.vkRecuperacao, 4096)) return { ok: false, erro: 'Pedido inválido. Recarregue a tela e tente de novo.' }
  if (!trocaMestra && novo.vkRecuperacao === undefined) return { ok: false, erro: 'Nada para trocar.' }
  try {
    if (!(await repo.casaPessoalId())) return { ok: false, erro: MSG_SEM_CASA }
    const mudou = await repo.trocarEnvelopes({ vkMestra: esp.vkMestra, vkRecuperacao: esp.vkRecuperacao }, {
      ...(trocaMestra ? { kdf: novo.kdf, salt: novo.salt, vkMestra: novo.vkMestra } : {}),
      ...(novo.vkRecuperacao !== undefined ? { vkRecuperacao: novo.vkRecuperacao } : {}),
    })
    return mudou ? { ok: true } : { ok: false, erro: 'O cofre mudou em outro aparelho. Recarregue a tela e tente de novo.' }
  } catch (err) {
    return falhou('trocar as chaves do cofre', err)
  }
}

export type EntradaItemCofre = { id: unknown; iv: unknown; blob: unknown; versao?: unknown }

// Sem `versao` = item novo. Com `versao` = alteração: só vale se o item ainda está na versão que a pessoa viu.
export async function salvarItemCofre(repo: CofreRepo, e: EntradaItemCofre): Promise<RespostaAcao> {
  if (!ehUuid(e.id) || !ehB64(e.iv, 64) || !ehB64(e.blob, 262144)) return { ok: false, erro: 'Item inválido. Recarregue a tela e tente de novo.' }
  if (e.versao !== undefined && !inteiro(e.versao, 1, 1_000_000)) return { ok: false, erro: 'Item inválido. Recarregue a tela e tente de novo.' }
  try {
    const casaId = await repo.casaPessoalId()
    if (!casaId) return { ok: false, erro: MSG_SEM_CASA }
    if (e.versao === undefined) {
      return (await repo.criarItem({ id: e.id, casaId, iv: e.iv, blob: e.blob })) ? { ok: true } : { ok: false, erro: 'Esse item já existe. Recarregue a tela.' }
    }
    const ok = await repo.atualizarItem(casaId, e.id, e.versao as number, { iv: e.iv, blob: e.blob })
    return ok ? { ok: true } : { ok: false, erro: 'Esse item mudou em outro aparelho (ou foi para a lixeira). Recarregue a tela e confira antes de salvar de novo.' }
  } catch (err) {
    return falhou('salvar o item', err)
  }
}

async function comCasa(repo: CofreRepo, id: unknown, f: (casaId: string, id: string) => Promise<boolean>, naoAchou: string, acao: string): Promise<RespostaAcao> {
  if (!ehUuid(id)) return { ok: false, erro: 'Item inválido. Recarregue a tela e tente de novo.' }
  try {
    const casaId = await repo.casaPessoalId()
    if (!casaId) return { ok: false, erro: MSG_SEM_CASA }
    return (await f(casaId, id)) ? { ok: true } : { ok: false, erro: naoAchou }
  } catch (err) {
    return falhou(acao, err)
  }
}

export const mandarItemParaLixeira = (repo: CofreRepo, id: unknown, agora: Date = new Date()) =>
  comCasa(repo, id, (c, i) => repo.definirApagado(c, i, agora.toISOString()), 'Não encontrei esse item. Recarregue a tela.', 'mandar o item para a lixeira')

export const restaurarItemDaLixeira = (repo: CofreRepo, id: unknown) =>
  comCasa(repo, id, (c, i) => repo.definirApagado(c, i, null), 'Não encontrei esse item. Recarregue a tela.', 'restaurar o item')

// Só apaga de vez o que JÁ está na lixeira.
export const excluirItemParaSempre = (repo: CofreRepo, id: unknown) =>
  comCasa(repo, id, (c, i) => repo.excluirItem(c, i), 'Esse item não está na lixeira (ou já foi excluído). Recarregue a tela.', 'excluir o item')

export async function esvaziarMinhaLixeira(repo: CofreRepo): Promise<RespostaAcao> {
  try {
    const casaId = await repo.casaPessoalId()
    if (!casaId) return { ok: false, erro: MSG_SEM_CASA }
    await repo.esvaziarLixeira(casaId)
    return { ok: true }
  } catch (err) {
    return falhou('esvaziar a lixeira', err)
  }
}

// Nunca registra conteúdo: só a ação e a mensagem técnica do banco (que não carrega dados do cofre).
function falhou(acao: string, err: unknown): RespostaAcao {
  console.error(`falha ao ${acao}:`, err instanceof Error ? err.message : 'erro desconhecido')
  return { ok: false, erro: MSG_FALHA }
}
