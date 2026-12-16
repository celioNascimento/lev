import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { abrirSensivel, cifrarSensivel, ErroFicha, type ChavesDaFicha, type Cifrado } from '@/lib/familia/ficha-cripto'
import { FICHA_VAZIA_ABERTA, FICHA_VAZIA_SENSIVEL, sensivelParaOFilho, validarFicha, type FichaAberta, type FichaSensivel } from '@/lib/familia/ficha-filho'
import type { MembroGestao } from '@/lib/familia/gestao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { ocorrenciasEntre, somarDias, type Compromisso } from '@/lib/quadro/agenda'
import type { ContextoGestao } from './familia-gestao'

// Ficha da criança (docs/passagem-perfil-dormente-filhos.md). Qualquer adulto da família vê e edita; o filho, depois de ter acesso, só lê.
// A parte sensível é cifrada aqui, no servidor, antes de ir ao banco. Fala com o banco só pela interface FichaRepo.

export type AbertaGravada = FichaAberta & { saudeLiberada: boolean; compromissosLiberados: boolean }

export interface FichaRepo {
  aberto(): boolean
  // A família da pessoa e o papel dela (vem do banco, pelo login). Aqui só importa ser adulto; não precisa de permissão de gerir.
  contexto(): Promise<ContextoGestao | null>
  // Só chamar depois de contexto() confirmar a família.
  membros(casaId: string): Promise<MembroGestao[]>
  lerAberta(filhoId: string): Promise<AbertaGravada | null>
  gravarAberta(casaId: string, filhoId: string, aberta: FichaAberta, liberacoes: Liberacoes, porQuem: string): Promise<void>
  // Os compromissos ligados ao filho (o adulto vê tudo, pelo cliente de serviço). Só chamar depois de confirmar adulto e família.
  compromissosDoFilho(casaId: string, filhoId: string): Promise<Compromisso[]>
  lerSensivel(filhoId: string): Promise<Cifrado | null>
  gravarSensivel(casaId: string, filhoId: string, cifrado: Cifrado): Promise<void>
}

export type Liberacoes = { saudeLiberada: boolean; compromissosLiberados: boolean }
// Um compromisso do filho, do jeito que a ficha mostra: só o que identifica e quando é (nada de custo).
export type CompromissoDaFicha = { id: string; titulo: string; dia: string; horaInicio: string | null; local: string | null }
export type FichaDaCrianca = {
  aberta: FichaAberta; sensivel: FichaSensivel; saudeLiberada: boolean; compromissosLiberados: boolean; podeEditar: boolean
  // Só o adulto recebe a lista (o filho vê os compromissos dele na agenda do Quadro).
  compromissos: CompromissoDaFicha[]
}
export type RespostaFicha = { ok: true; ficha: FichaDaCrianca } | { ok: false; erro: string }
export type RespostaSalvar = { ok: true } | { ok: false; erro: string }

const NAO_AUTORIZADO = { ok: false as const, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SEM_CHAVE = { ok: false as const, erro: 'A proteção das fichas ainda não foi configurada. Avise quem cuida do Levia.' }
const NAO_ABRIU = { ok: false as const, erro: 'Não foi possível abrir essa ficha agora.' }

// Devolve o filho da família indicado ou o motivo da recusa. Não revela se o id existe em outra família.
async function filhoDaFamilia(r: FichaRepo, filhoId: unknown): Promise<{ ctx: ContextoGestao; alvo: MembroGestao } | { ok: false; erro: string }> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (typeof filhoId !== 'string' || !ID.test(filhoId)) return { ok: false, erro: 'Escolha um filho.' }
  const alvo = (await r.membros(ctx.casaId)).find((m) => m.userId === filhoId && m.papel === 'filho')
  if (!alvo) return { ok: false, erro: 'Esse filho não faz parte da família.' }
  return { ctx, alvo }
}
const recusado = (x: { ctx: ContextoGestao; alvo: MembroGestao } | { ok: false; erro: string }): x is { ok: false; erro: string } => 'ok' in x

function erroDaChave(e: unknown): { ok: false; erro: string } {
  if (e instanceof ErroFicha) return e.codigo === 'chave_ausente' || e.codigo === 'chave_invalida' ? SEM_CHAVE : NAO_ABRIU
  throw e
}

// Quantos dias à frente e quantos compromissos a ficha mostra.
export const DIAS_NA_FICHA = 90
export const MAXIMO_NA_FICHA = 5

// Os próximos compromissos do filho (os que repetem entram uma vez por dia em que caem), do mais próximo ao mais distante.
export function proximosDoFilho(compromissos: readonly Compromisso[], hoje: string): CompromissoDaFicha[] {
  return ocorrenciasEntre([...compromissos], hoje, somarDias(hoje, DIAS_NA_FICHA))
    .slice(0, MAXIMO_NA_FICHA)
    .map((o) => ({ id: o.compromisso.id, titulo: o.compromisso.titulo, dia: o.dia, horaInicio: o.compromisso.horaInicio, local: o.compromisso.local }))
}

export async function lerFicha(r: FichaRepo, chaves: () => ChavesDaFicha, usuarioId: string, filhoId: unknown, hoje: string = diaDeHoje()): Promise<RespostaFicha> {
  const f = await filhoDaFamilia(r, filhoId)
  if (recusado(f)) return f
  const adulto = f.ctx.papel === 'adulto'
  // O filho lê só a própria ficha, e só depois de ter acesso (o dormente nem entra).
  const proprio = f.ctx.papel === 'filho' && usuarioId === f.alvo.userId && f.alvo.dormente !== true
  if (!adulto && !proprio) return { ok: false, erro: 'Você não pode ver essa ficha.' }

  const aberta = await r.lerAberta(f.alvo.userId)
  const cifrado = await r.lerSensivel(f.alvo.userId)
  let sensivel = FICHA_VAZIA_SENSIVEL
  if (cifrado) {
    try {
      sensivel = abrirSensivel(chaves(), cifrado, { casaId: f.ctx.casaId, filhoId: f.alvo.userId })
    } catch (e) {
      return erroDaChave(e)
    }
  }
  const saudeLiberada = aberta?.saudeLiberada ?? false
  const compromissosLiberados = aberta?.compromissosLiberados ?? false
  const { saudeLiberada: _ignorada, compromissosLiberados: _ignorada2, ...soAberta } = aberta ?? { ...FICHA_VAZIA_ABERTA, saudeLiberada: false, compromissosLiberados: false }
  void _ignorada
  void _ignorada2
  const compromissos = adulto ? proximosDoFilho(await r.compromissosDoFilho(f.ctx.casaId, f.alvo.userId), hoje) : []
  return { ok: true, ficha: { aberta: soAberta, sensivel: adulto ? sensivel : sensivelParaOFilho(sensivel, saudeLiberada), saudeLiberada, compromissosLiberados, podeEditar: adulto, compromissos } }
}

export async function salvarFicha(r: FichaRepo, chaves: () => ChavesDaFicha, usuarioId: string, filhoId: unknown, entrada: unknown, hoje: Date = new Date()): Promise<RespostaSalvar> {
  const f = await filhoDaFamilia(r, filhoId)
  if (recusado(f)) return f
  if (f.ctx.papel !== 'adulto') return { ok: false, erro: 'Só um adulto da família pode preencher a ficha.' }
  const v = validarFicha(entrada, hoje)
  if (!v.ok) return v
  const atual = await r.lerAberta(f.alvo.userId)
  const pedidas = typeof entrada === 'object' && entrada !== null ? (entrada as { saudeLiberada?: unknown; compromissosLiberados?: unknown }) : {}
  // Cada liberação só muda quando vem um verdadeiro/falso; sem nada (ou outro tipo) fica como estava.
  const liberacoes: Liberacoes = {
    saudeLiberada: typeof pedidas.saudeLiberada === 'boolean' ? pedidas.saudeLiberada : (atual?.saudeLiberada ?? false),
    compromissosLiberados: typeof pedidas.compromissosLiberados === 'boolean' ? pedidas.compromissosLiberados : (atual?.compromissosLiberados ?? false),
  }
  let cifrado: Cifrado
  try {
    cifrado = cifrarSensivel(chaves(), v.sensivel, { casaId: f.ctx.casaId, filhoId: f.alvo.userId })
  } catch (e) {
    return erroDaChave(e)
  }
  // Primeiro a parte sensível: se ela falhar, nada mudou.
  await r.gravarSensivel(f.ctx.casaId, f.alvo.userId, cifrado)
  await r.gravarAberta(f.ctx.casaId, f.alvo.userId, v.aberta, liberacoes, usuarioId)
  return { ok: true }
}
