import type { Membro } from '@/lib/quadro/agenda'
import { MAX_TAREFAS_ABERTAS, podeCriarTarefa, podeEditarTarefa, podeMudarPrivacidade, podeReceberTarefa, podeVerTarefa, precisaConferir, proximoPrazo, validarNovaTarefa, type NovaTarefa, type Tarefa } from '@/lib/quadro/tarefas'
import { avisoNovaTarefa } from '@/lib/quadro/avisos'
import type { RespostaAcao } from './personalizacao'
import type { ContextoQuadro } from './quadro-compras'
import { semAviso, type Avisar } from './quadro-avisos'

// Tarefas do Quadro: criar, marcar como feita, conferir e apagar. O responsável marca "feita"; o adulto confere.
// Tarefa de adulto fecha ao marcar. Se a tarefa repete toda semana, a da semana seguinte nasce quando ela fecha.
// Fala com o banco só pela interface TarefasRepo, para testar sem rede.

export type NovaDoBanco = NovaTarefa & { origemId: string | null }

export interface TarefasRepo {
  contexto(): Promise<ContextoQuadro | null>
  membros(casaId: string): Promise<Membro[]>
  // Sempre presas à casa: o cliente de serviço ignora o RLS, então a casa entra em toda condição.
  tarefa(casaId: string, id: string): Promise<Tarefa | null>
  contarAbertas(casaId: string): Promise<number>
  criar(casaId: string, criadoPor: string, responsavelId: string, dados: NovaDoBanco): Promise<void>
  // Grava feita_em (nulo desmarca). Só vale se a tarefa ainda não foi conferida. Devolve se gravou.
  definirFeita(casaId: string, id: string, feitaEm: string | null): Promise<boolean>
  // Grava a conferência. Só vale se a tarefa está feita e ainda não foi conferida: devolve se foi esta chamada que conferiu.
  // `feitaEm` só entra quando o próprio adulto fecha a própria tarefa (feita e conferida de uma vez).
  conferir(casaId: string, id: string, quem: string, quando: string, feitaEm?: string): Promise<boolean>
  // Troca os dados da tarefa. Só vale enquanto ela não foi conferida. Devolve se gravou.
  atualizar(casaId: string, id: string, dados: NovaTarefa & { responsavelId: string }): Promise<boolean>
  definirPrivada(casaId: string, id: string, privada: boolean): Promise<boolean>
  apagar(casaId: string, id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SO_LEITURA: RespostaAcao = { ok: false, erro: 'Esta tela só mostra as tarefas. Para mexer, use o seu celular.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function criarTarefa(
  r: TarefasRepo,
  usuarioId: string,
  e: { titulo: unknown; materia?: unknown; prazo: unknown; repeteSemanal?: unknown; privada?: unknown; responsavelId: unknown },
  hoje: string,
  // Quem recebeu a tarefa de outra pessoa é avisado na hora (chave "Casa e família"). Por padrão ninguém é avisado.
  avisar: Avisar = semAviso,
): Promise<RespostaAcao> {
  const v = validarNovaTarefa(e, hoje)
  if (!v.ok) return v
  if (typeof e.responsavelId !== 'string' || !ID.test(e.responsavelId)) return { ok: false, erro: 'Escolha quem vai fazer a tarefa.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return SO_LEITURA
  if (!podeCriarTarefa(ctx.papel, usuarioId, e.responsavelId)) return { ok: false, erro: 'Você só pode criar tarefas para você mesmo. Peça a um adulto para criar as outras.' }
  const membros = await r.membros(ctx.casaId)
  const responsavel = membros.find((m) => m.userId === e.responsavelId)
  if (!responsavel || !podeReceberTarefa(responsavel.papel)) return { ok: false, erro: 'Essa pessoa não faz parte da família.' }
  if ((await r.contarAbertas(ctx.casaId)) >= MAX_TAREFAS_ABERTAS) return { ok: false, erro: 'Há tarefas demais esperando. Confira ou apague algumas antes de somar outras.' }
  await r.criar(ctx.casaId, usuarioId, responsavel.userId, { ...v.valor, origemId: null })
  if (responsavel.userId !== usuarioId) await avisar([responsavel.userId], avisoNovaTarefa(v.valor))
  return { ok: true }
}

// Quando uma tarefa que se repete fecha, nasce a da semana seguinte (só se a pessoa ainda faz parte da família).
async function criarSeguinte(r: TarefasRepo, casaId: string, t: Tarefa, quemAgiu: string, hoje: string, membros: Membro[]): Promise<void> {
  if (!t.repeteSemanal) return
  const dono = membros.find((m) => m.userId === t.responsavelId)
  if (!dono || !podeReceberTarefa(dono.papel)) return
  await r.criar(casaId, t.criadoPor ?? quemAgiu, t.responsavelId, { titulo: t.titulo, materia: t.materia, prazo: proximoPrazo(t.prazo, hoje), repeteSemanal: true, privada: t.privada, origemId: t.id })
}

async function tarefaDaCasa(r: TarefasRepo, usuarioId: string, id: unknown): Promise<{ ctx: ContextoQuadro; t: Tarefa } | RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return SO_LEITURA
  const t = await r.tarefa(ctx.casaId, id)
  // O cliente de serviço ignora o RLS: a tarefa privada de outra pessoa é tratada como se não existisse.
  if (!t || !podeVerTarefa(t, ctx.papel, usuarioId)) return { ok: false, erro: 'Tarefa não encontrada.' }
  return { ctx, t }
}

const recusado = (x: { ctx: ContextoQuadro; t: Tarefa } | RespostaAcao): x is RespostaAcao => 'ok' in x

// Quem recebeu a tarefa marca como feita (ou desmarca). O adulto também pode desmarcar ("devolver"), para pedir que refaçam.
export async function marcarTarefa(r: TarefasRepo, usuarioId: string, e: { id: unknown; feita: unknown }, hoje: string, agora: string = new Date().toISOString()): Promise<RespostaAcao> {
  if (typeof e.feita !== 'boolean') return { ok: false, erro: 'Pedido inválido.' }
  const x = await tarefaDaCasa(r, usuarioId, e.id)
  if (recusado(x)) return x
  const { ctx, t } = x
  if (t.conferidaEm) return { ok: false, erro: 'Esta tarefa já foi conferida.' }

  if (!e.feita) {
    if (t.responsavelId !== usuarioId && ctx.papel !== 'adulto') return { ok: false, erro: 'Só quem recebeu a tarefa, ou um adulto, pode desmarcar.' }
    if (!t.feitaEm) return { ok: true }
    await r.definirFeita(ctx.casaId, t.id, null)
    return { ok: true }
  }

  if (t.responsavelId !== usuarioId) return { ok: false, erro: 'Só quem recebeu a tarefa marca como feita. O adulto confere depois.' }
  if (t.feitaEm) return { ok: true }
  const membros = await r.membros(ctx.casaId)
  const dono = membros.find((m) => m.userId === t.responsavelId)
  if (dono && precisaConferir(dono.papel)) {
    await r.definirFeita(ctx.casaId, t.id, agora)
    return { ok: true }
  }
  // Tarefa de adulto: marcar já fecha.
  if (await r.conferir(ctx.casaId, t.id, usuarioId, agora, agora)) await criarSeguinte(r, ctx.casaId, t, usuarioId, hoje, membros)
  return { ok: true }
}

// O adulto confere o que o filho marcou como feito. Isso fecha a tarefa e, se ela repete, cria a da semana seguinte.
export async function conferirTarefa(r: TarefasRepo, usuarioId: string, id: unknown, hoje: string, agora: string = new Date().toISOString()): Promise<RespostaAcao> {
  const x = await tarefaDaCasa(r, usuarioId, id)
  if (recusado(x)) return x
  const { ctx, t } = x
  if (ctx.papel !== 'adulto') return { ok: false, erro: 'Só os adultos conferem as tarefas.' }
  if (t.conferidaEm) return { ok: true }
  if (!t.feitaEm) return { ok: false, erro: 'Esta tarefa ainda não foi marcada como feita.' }
  if (await r.conferir(ctx.casaId, t.id, usuarioId, agora)) await criarSeguinte(r, ctx.casaId, t, usuarioId, hoje, await r.membros(ctx.casaId))
  return { ok: true }
}

// Adulto apaga qualquer tarefa; o filho só as que ele mesmo criou.
export async function apagarTarefa(r: TarefasRepo, usuarioId: string, id: unknown): Promise<RespostaAcao> {
  const x = await tarefaDaCasa(r, usuarioId, id)
  if (recusado(x)) return x
  const { ctx, t } = x
  if (ctx.papel !== 'adulto' && t.criadoPor !== usuarioId) return { ok: false, erro: 'Só quem criou a tarefa, ou um adulto, pode apagar.' }
  await r.apagar(ctx.casaId, t.id)
  return { ok: true }
}

// Edita a tarefa inteira (título, matéria, prazo, quem faz, repetição, privada). Adulto, ou o filho que criou a tarefa para si.
// O prazo só precisa estar no futuro se foi mudado: uma tarefa atrasada pode ter só o título corrigido.
export async function editarTarefa(
  r: TarefasRepo,
  usuarioId: string,
  e: { id: unknown; titulo: unknown; materia?: unknown; prazo: unknown; repeteSemanal?: unknown; privada?: unknown; responsavelId: unknown },
  hoje: string,
  avisar: Avisar = semAviso,
): Promise<RespostaAcao> {
  const x = await tarefaDaCasa(r, usuarioId, e.id)
  if (recusado(x)) return x
  const { ctx, t } = x
  if (t.conferidaEm) return { ok: false, erro: 'Esta tarefa já foi conferida e não pode mais ser editada.' }
  if (!podeEditarTarefa(t, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem criou a tarefa, ou um adulto, pode editar.' }
  const v = validarNovaTarefa(e, e.prazo === t.prazo ? '0000-01-01' : hoje)
  if (!v.ok) return v
  if (typeof e.responsavelId !== 'string' || !ID.test(e.responsavelId)) return { ok: false, erro: 'Escolha quem vai fazer a tarefa.' }
  if (!podeCriarTarefa(ctx.papel, usuarioId, e.responsavelId)) return { ok: false, erro: 'Você só pode deixar a tarefa para você mesmo.' }
  const responsavel = (await r.membros(ctx.casaId)).find((m) => m.userId === e.responsavelId)
  if (!responsavel || !podeReceberTarefa(responsavel.papel)) return { ok: false, erro: 'Essa pessoa não faz parte da família.' }
  if (responsavel.userId !== t.responsavelId && t.feitaEm) return { ok: false, erro: 'Devolva a tarefa antes de passar para outra pessoa.' }
  if (!(await r.atualizar(ctx.casaId, t.id, { ...v.valor, responsavelId: responsavel.userId }))) return { ok: false, erro: 'Esta tarefa já foi conferida e não pode mais ser editada.' }
  // Só avisa quando a tarefa passou para OUTRA pessoa (e não foi a própria pessoa que mexeu).
  if (responsavel.userId !== t.responsavelId && responsavel.userId !== usuarioId) await avisar([responsavel.userId], avisoNovaTarefa(v.valor))
  return { ok: true }
}

// Esconde a tarefa do irmão (e do tablet) ou volta a mostrar. Quem recebeu a tarefa decide; o adulto também pode mudar.
export async function mudarPrivacidade(r: TarefasRepo, usuarioId: string, e: { id: unknown; privada: unknown }): Promise<RespostaAcao> {
  if (typeof e.privada !== 'boolean') return { ok: false, erro: 'Pedido inválido.' }
  const x = await tarefaDaCasa(r, usuarioId, e.id)
  if (recusado(x)) return x
  const { ctx, t } = x
  if (!podeMudarPrivacidade(t, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem recebeu a tarefa, ou um adulto, pode mudar quem a vê.' }
  await r.definirPrivada(ctx.casaId, t.id, e.privada)
  return { ok: true }
}
