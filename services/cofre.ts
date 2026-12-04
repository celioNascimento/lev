import { FORMATO, type ParamsKdf, type PerfilCofre } from '@/lib/cofre/formato'
import type { AvisoSaida, CasaDoCofre, ChaveDaCasa, MembroCofre } from '@/lib/cofre/familia'
import type { RespostaAcao } from './personalizacao'

// Regras do cofre no servidor. O servidor NUNCA vê senha, chave aberta nem texto aberto: só recebe blocos cifrados (base64) e confere
// o FORMATO (tamanho, alfabeto, parâmetros do Argon2id). Quem decifra é o aparelho. Banco por trás da interface `CofreRepo`.
// Dois espaços: "Meu" (casa pessoal, cifrado com a chave do cofre da pessoa) e "Família" (casa da família, cifrado com a chave da família,
// que cada adulto liberado guarda envelopada para si). Toda gravação confere que a casa é de quem pede (o cliente de serviço ignora o RLS).

export type LinhaItemCofre = { id: string; casaId: string; iv: string; blob: string; versao: number; apagadoEm: string | null; atualizadoEm: string }

export interface CofreRepo {
  // As casas que o login enxerga (RLS: só com 2º fator). Vazia se a pessoa não passou pelo 2º fator.
  casas(): Promise<CasaDoCofre[]>
  // A casa pessoal da pessoa (onde ficam os itens do "Meu cofre"). Nula se não tem, ou se o login não passou pelo 2º fator.
  casaPessoalId(): Promise<string | null>
  // undefined = a tabela ainda não existe neste banco (migration não aplicada); null = a pessoa ainda não criou o cofre.
  lerPerfil(): Promise<PerfilCofre | null | undefined>
  listarItens(casaIds: string[]): Promise<LinhaItemCofre[]>
  criarPerfil(perfil: PerfilCofre): Promise<boolean>
  // Só troca se os envelopes de hoje ainda são os que o aparelho viu (impede que uma tela velha desfaça uma troca mais nova).
  trocarEnvelopes(esperado: { vkMestra: string; vkRecuperacao: string }, novo: Partial<Pick<PerfilCofre, 'kdf' | 'salt' | 'vkMestra' | 'vkRecuperacao'>>): Promise<boolean>
  criarItem(linha: { id: string; casaId: string; iv: string; blob: string }): Promise<boolean>
  atualizarItem(casaId: string, id: string, versaoEsperada: number, novo: { iv: string; blob: string }): Promise<boolean>
  definirApagado(casaId: string, id: string, quando: string | null): Promise<boolean>
  excluirItem(casaId: string, id: string): Promise<boolean>
  esvaziarLixeira(casaId: string): Promise<number>
  // --- Família ---
  // O envelope da chave da família desta pessoa. undefined = tabela ausente (migration não aplicada); null = ainda não liberada.
  lerChaveDaCasa(casaId: string): Promise<ChaveDaCasa | null | undefined>
  // Quem divide a casa (nome, chave pública, se já tem a chave). undefined = função ausente (migration não aplicada).
  listarMembros(casaId: string): Promise<MembroCofre[] | undefined>
  listarAvisos(casaId: string): Promise<AvisoSaida[]>
  // Alguém já tem a chave da família nesta casa?
  existeChaveNaCasa(casaId: string): Promise<boolean>
  // false = a chave da família já tinha sido criada (ou esta pessoa já tinha a dela).
  criarChaveDaCasa(l: { casaId: string; envelope: string; dePublica: string }): Promise<boolean>
  liberarMembro(l: { casaId: string; destinoId: string; envelope: string; dePublica: string }): Promise<boolean>
  dispensarAviso(id: string): Promise<boolean>
}

const MSG_SEM_CASA = 'Não encontrei o seu espaço pessoal. Entre de novo (com o código do aplicativo) e tente outra vez.'
const MSG_SEM_ESPACO = 'Não encontrei esse espaço. Recarregue a tela e tente de novo.'
const MSG_SEM_CHAVE = 'O cofre da Família ainda não foi liberado para você. Veja em Segurança.'
const MSG_FALHA = 'Não foi possível salvar agora. Tente de novo em instantes.'
const MSG_PEDIDO = 'Pedido inválido. Recarregue a tela e tente de novo.'
const MSG_ITEM = 'Item inválido. Recarregue a tela e tente de novo.'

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
  if (!esp || !novo || !ehSelado(esp.vkMestra, 4096) || !ehSelado(esp.vkRecuperacao, 4096)) return { ok: false, erro: MSG_PEDIDO }
  const trocaMestra = novo.kdf !== undefined || novo.salt !== undefined || novo.vkMestra !== undefined
  if (trocaMestra && !(kdfValido(novo.kdf) && ehB64(novo.salt, 128) && String(novo.salt).length >= 16 && ehSelado(novo.vkMestra, 4096))) return { ok: false, erro: MSG_PEDIDO }
  if (novo.vkRecuperacao !== undefined && !ehSelado(novo.vkRecuperacao, 4096)) return { ok: false, erro: MSG_PEDIDO }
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

type Casa = { ok: true; casaId: string } | { ok: false; erro: string }

// Onde um item vive. Sem `casaId` é o "Meu cofre" (a casa pessoal). Com `casaId` a casa precisa ser uma das da pessoa (o servidor confere,
// porque a gravação usa o cliente de serviço) e, se for a da família, a pessoa precisa já ter recebido a chave da família.
async function resolverCasa(repo: CofreRepo, casaId: unknown): Promise<Casa> {
  if (casaId === undefined) {
    const pessoal = await repo.casaPessoalId()
    return pessoal ? { ok: true, casaId: pessoal } : { ok: false, erro: MSG_SEM_CASA }
  }
  if (!ehUuid(casaId)) return { ok: false, erro: MSG_ITEM }
  const casa = (await repo.casas()).find((c) => c.id === casaId)
  if (!casa) return { ok: false, erro: MSG_SEM_ESPACO }
  if (casa.tipo === 'familia' && !(await repo.lerChaveDaCasa(casa.id))) return { ok: false, erro: MSG_SEM_CHAVE }
  return { ok: true, casaId: casa.id }
}

export type EntradaItemCofre = { id: unknown; iv: unknown; blob: unknown; versao?: unknown; casaId?: unknown }

// Sem `versao` = item novo. Com `versao` = alteração: só vale se o item ainda está na versão que a pessoa viu.
export async function salvarItemCofre(repo: CofreRepo, e: EntradaItemCofre): Promise<RespostaAcao> {
  if (!ehUuid(e.id) || !ehB64(e.iv, 64) || !ehB64(e.blob, 262144)) return { ok: false, erro: MSG_ITEM }
  if (e.versao !== undefined && !inteiro(e.versao, 1, 1_000_000)) return { ok: false, erro: MSG_ITEM }
  try {
    const casa = await resolverCasa(repo, e.casaId)
    if (!casa.ok) return { ok: false, erro: casa.erro }
    if (e.versao === undefined) {
      return (await repo.criarItem({ id: e.id, casaId: casa.casaId, iv: e.iv, blob: e.blob })) ? { ok: true } : { ok: false, erro: 'Esse item já existe. Recarregue a tela.' }
    }
    const ok = await repo.atualizarItem(casa.casaId, e.id, e.versao as number, { iv: e.iv, blob: e.blob })
    return ok ? { ok: true } : { ok: false, erro: 'Esse item mudou em outro aparelho (ou foi para a lixeira). Recarregue a tela e confira antes de salvar de novo.' }
  } catch (err) {
    return falhou('salvar o item', err)
  }
}

export type AlvoItem = { id: unknown; casaId?: unknown }

async function comCasa(repo: CofreRepo, alvo: AlvoItem, f: (casaId: string, id: string) => Promise<boolean>, naoAchou: string, acao: string): Promise<RespostaAcao> {
  if (!ehUuid(alvo.id)) return { ok: false, erro: MSG_ITEM }
  try {
    const casa = await resolverCasa(repo, alvo.casaId)
    if (!casa.ok) return { ok: false, erro: casa.erro }
    return (await f(casa.casaId, alvo.id)) ? { ok: true } : { ok: false, erro: naoAchou }
  } catch (err) {
    return falhou(acao, err)
  }
}

export const mandarItemParaLixeira = (repo: CofreRepo, alvo: AlvoItem, agora: Date = new Date()) =>
  comCasa(repo, alvo, (c, i) => repo.definirApagado(c, i, agora.toISOString()), 'Não encontrei esse item. Recarregue a tela.', 'mandar o item para a lixeira')

export const restaurarItemDaLixeira = (repo: CofreRepo, alvo: AlvoItem) =>
  comCasa(repo, alvo, (c, i) => repo.definirApagado(c, i, null), 'Não encontrei esse item. Recarregue a tela.', 'restaurar o item')

// Só apaga de vez o que JÁ está na lixeira.
export const excluirItemParaSempre = (repo: CofreRepo, alvo: AlvoItem) =>
  comCasa(repo, alvo, (c, i) => repo.excluirItem(c, i), 'Esse item não está na lixeira (ou já foi excluído). Recarregue a tela.', 'excluir o item')

export async function esvaziarMinhaLixeira(repo: CofreRepo, casaId?: unknown): Promise<RespostaAcao> {
  try {
    const casa = await resolverCasa(repo, casaId)
    if (!casa.ok) return { ok: false, erro: casa.erro }
    await repo.esvaziarLixeira(casa.casaId)
    return { ok: true }
  } catch (err) {
    return falhou('esvaziar a lixeira', err)
  }
}

// --- Cofre da Família ---------------------------------------------------------------------------------------------------------------

const MSG_JA_ATIVADA = 'A Família já foi ativada. Recarregue a tela e peça a liberação a quem já tem a chave.'

async function casaDaFamilia(repo: CofreRepo, casaId: unknown): Promise<{ ok: true; casaId: string } | { ok: false; erro: string }> {
  if (!ehUuid(casaId)) return { ok: false, erro: MSG_PEDIDO }
  const casa = (await repo.casas()).find((c) => c.id === casaId)
  if (!casa || casa.tipo !== 'familia') return { ok: false, erro: MSG_SEM_ESPACO }
  return { ok: true, casaId: casa.id }
}

// Ativa o cofre da Família (é opcional): quem ativa cria a chave da família e guarda o envelope dela para si. Só uma vez por casa.
// A chave PÚBLICA de quem envelopou vem do perfil gravado, nunca do pedido.
export async function ativarCofreDaFamilia(repo: CofreRepo, e: { casaId: unknown; envelope: unknown }): Promise<RespostaAcao> {
  if (!ehSelado(e?.envelope, 4096)) return { ok: false, erro: MSG_PEDIDO }
  try {
    const casa = await casaDaFamilia(repo, e.casaId)
    if (!casa.ok) return casa
    const perfil = await repo.lerPerfil()
    if (!perfil) return { ok: false, erro: 'Crie o seu cofre antes de ativar o da Família.' }
    if (await repo.existeChaveNaCasa(casa.casaId)) return { ok: false, erro: MSG_JA_ATIVADA }
    const criada = await repo.criarChaveDaCasa({ casaId: casa.casaId, envelope: e.envelope, dePublica: perfil.chavePublica })
    return criada ? { ok: true } : { ok: false, erro: MSG_JA_ATIVADA }
  } catch (err) {
    return falhou('ativar o cofre da Família', err)
  }
}

export type EntradaLiberar = { casaId: unknown; destinoId: unknown; destinoChavePublica: unknown; envelope: unknown }

// Libera uma pessoa da casa para o cofre da Família. Quem libera já precisa ter a chave. O servidor confere que a pessoa é da casa, tem cofre
// e que a chave pública que o aparelho viu (e que gerou o código de conferência) é a mesma gravada no banco.
export async function liberarMembroDoCofre(repo: CofreRepo, e: EntradaLiberar): Promise<RespostaAcao> {
  if (!ehUuid(e?.destinoId) || !ehB64(e.destinoChavePublica, 4096) || !ehSelado(e.envelope, 4096)) return { ok: false, erro: MSG_PEDIDO }
  try {
    const casa = await casaDaFamilia(repo, e.casaId)
    if (!casa.ok) return casa
    if (!(await repo.lerChaveDaCasa(casa.casaId))) return { ok: false, erro: 'Só quem já tem a chave da Família pode liberar outra pessoa.' }
    const perfil = await repo.lerPerfil()
    if (!perfil) return { ok: false, erro: 'Crie o seu cofre antes de liberar outra pessoa.' }
    const membros = await repo.listarMembros(casa.casaId)
    if (!membros) return { ok: false, erro: 'O cofre da Família ainda não está disponível neste ambiente.' }
    const alvo = membros.find((m) => m.userId === e.destinoId)
    if (!alvo) return { ok: false, erro: 'Essa pessoa não faz parte da Família.' }
    if (alvo.souEu) return { ok: false, erro: 'Você já tem a chave da Família.' }
    if (alvo.liberado) return { ok: false, erro: 'Essa pessoa já foi liberada. Recarregue a tela.' }
    if (!alvo.chavePublica) return { ok: false, erro: 'Essa pessoa ainda não criou o cofre dela.' }
    if (alvo.chavePublica !== e.destinoChavePublica) return { ok: false, erro: 'A chave dessa pessoa mudou. Recarregue a tela e confira o código de novo.' }
    const feito = await repo.liberarMembro({ casaId: casa.casaId, destinoId: alvo.userId, envelope: e.envelope, dePublica: perfil.chavePublica })
    return feito ? { ok: true } : { ok: false, erro: 'Essa pessoa já foi liberada. Recarregue a tela.' }
  } catch (err) {
    return falhou('liberar a pessoa', err)
  }
}

export async function dispensarAvisoDeSaida(repo: CofreRepo, id: unknown): Promise<RespostaAcao> {
  if (!ehUuid(id)) return { ok: false, erro: MSG_PEDIDO }
  try {
    return (await repo.dispensarAviso(id)) ? { ok: true } : { ok: false, erro: 'Não encontrei esse aviso. Recarregue a tela.' }
  } catch (err) {
    return falhou('dispensar o aviso', err)
  }
}

// Nunca registra conteúdo: só a ação e a mensagem técnica do banco (que não carrega dados do cofre).
function falhou(acao: string, err: unknown): RespostaAcao {
  console.error(`falha ao ${acao}:`, err instanceof Error ? err.message : 'erro desconhecido')
  return { ok: false, erro: MSG_FALHA }
}
