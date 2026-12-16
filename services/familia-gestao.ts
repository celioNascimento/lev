import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { podeMudarParaAdulto, podeMudarPermissao, podeRemover, nomeDaPessoa, type EntradaDoRegistro, type MembroGestao } from '@/lib/familia/gestao'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { RespostaAcao } from './personalizacao'

// Gestão da família: dar e tirar a permissão de gerir, tirar uma pessoa e passar um filho a adulto.
// Só adulto autorizado (pode_gerir) faz isso, e só com a chave FAMILIA_CADASTRO_ABERTO ligada. Fala com o banco só pela interface GestaoRepo.

export type ContextoGestao = { casaId: string; papel: PapelQuadro; podeGerir: boolean }

export interface GestaoRepo {
  aberto(): boolean
  // A família da pessoa, o papel dela e se ela pode gerir (vem do banco, pelo login).
  contexto(): Promise<ContextoGestao | null>
  // Lê com a chave de serviço; só chamar depois de contexto() confirmar que quem pede pode gerir.
  membros(casaId: string): Promise<MembroGestao[]>
  registro(casaId: string): Promise<EntradaDoRegistro[]>
  temSegundoFator(userId: string): Promise<boolean>
  remover(casaId: string, ator: string, alvo: string, alvoNome: string): Promise<void>
  // Só para filho dormente: apaga o login bloqueado que ninguém usou (sem ele, a conta ficaria órfã).
  apagarLogin(userId: string): Promise<void>
  mudarParaAdulto(casaId: string, ator: string, alvo: string, alvoNome: string): Promise<void>
  definirPermissao(casaId: string, ator: string, alvo: string, alvoNome: string, valor: boolean): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SEM_PERMISSAO: RespostaAcao = { ok: false, erro: 'Só um adulto autorizado a gerir a família pode fazer isso.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Preparo = { ctx: ContextoGestao; membros: MembroGestao[]; alvo: MembroGestao }

async function preparar(r: GestaoRepo, alvoId: unknown): Promise<Preparo | RespostaAcao> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto' || !ctx.podeGerir) return SEM_PERMISSAO
  if (typeof alvoId !== 'string' || !ID.test(alvoId)) return { ok: false, erro: 'Escolha uma pessoa da família.' }
  const membros = await r.membros(ctx.casaId)
  const alvo = membros.find((m) => m.userId === alvoId)
  if (!alvo) return { ok: false, erro: 'Essa pessoa não faz parte da família.' }
  return { ctx, membros, alvo }
}

const recusado = (p: Preparo | RespostaAcao): p is RespostaAcao => 'ok' in p

// O banco confere de novo (e trava a casa); a mensagem dele sobre "pelo menos um adulto autorizado" chega até a tela.
async function gravar(f: () => Promise<void>): Promise<RespostaAcao> {
  try {
    await f()
    return { ok: true }
  } catch (e) {
    const texto = e instanceof Error ? e.message : ''
    if (texto.includes('pelo menos um adulto autorizado')) return { ok: false, erro: 'A família precisa de pelo menos um adulto autorizado.' }
    if (texto.includes('não faz parte da família')) return { ok: false, erro: 'Essa pessoa já não faz parte da família.' }
    throw e
  }
}

export async function removerPessoa(r: GestaoRepo, usuarioId: string, alvoId: unknown): Promise<RespostaAcao> {
  const p = await preparar(r, alvoId)
  if (recusado(p)) return p
  if (p.alvo.userId === usuarioId) return { ok: false, erro: 'Você não pode se tirar da família. Peça a outro adulto autorizado.' }
  if (!podeRemover(usuarioId, p.alvo, p.membros)) return { ok: false, erro: 'A família precisa de pelo menos um adulto autorizado.' }
  const feito = await gravar(() => r.remover(p.ctx.casaId, usuarioId, p.alvo.userId, nomeDaPessoa(p.alvo)))
  // Filho dormente nunca entrou: a ficha já saiu junto com a entrada na família; o login bloqueado também sai.
  if (feito.ok && p.alvo.dormente === true) await r.apagarLogin(p.alvo.userId).catch(() => {})
  return feito
}

export async function passarParaAdulto(r: GestaoRepo, usuarioId: string, alvoId: unknown): Promise<RespostaAcao> {
  const p = await preparar(r, alvoId)
  if (recusado(p)) return p
  if (!podeMudarParaAdulto(p.alvo)) return { ok: false, erro: 'Só um filho pode passar a adulto.' }
  if (p.alvo.dormente === true) return { ok: false, erro: 'Esse filho ainda não tem acesso. Dê o acesso antes.' }
  // Quem vira adulto entra no Levia com segundo fator: sem o código no celular dele, não tem como entrar como adulto.
  if (!(await r.temSegundoFator(p.alvo.userId))) return { ok: false, erro: 'Antes, essa pessoa precisa cadastrar o código de segurança no celular dela.' }
  return gravar(() => r.mudarParaAdulto(p.ctx.casaId, usuarioId, p.alvo.userId, nomeDaPessoa(p.alvo)))
}

export async function definirPermissao(r: GestaoRepo, usuarioId: string, alvoId: unknown, valor: unknown): Promise<RespostaAcao> {
  if (typeof valor !== 'boolean') return { ok: false, erro: 'Escolha dar ou tirar a permissão.' }
  const p = await preparar(r, alvoId)
  if (recusado(p)) return p
  if (!podeMudarPermissao(usuarioId, p.alvo)) return { ok: false, erro: 'Não dá para mudar a permissão dessa pessoa.' }
  if (p.alvo.podeGerir === valor) return { ok: true }
  return gravar(() => r.definirPermissao(p.ctx.casaId, usuarioId, p.alvo.userId, nomeDaPessoa(p.alvo), valor))
}

// Para a tela: devolve os membros e o registro, ou nulo se a chave está desligada ou a pessoa não pode gerir.
export async function lerGestao(r: GestaoRepo): Promise<{ casaId: string; membros: MembroGestao[]; registro: EntradaDoRegistro[] } | null> {
  if (!r.aberto()) return null
  const ctx = await r.contexto()
  if (!ctx || ctx.papel !== 'adulto' || !ctx.podeGerir) return null
  const [membros, registro] = await Promise.all([r.membros(ctx.casaId), r.registro(ctx.casaId)])
  return { casaId: ctx.casaId, membros, registro }
}
