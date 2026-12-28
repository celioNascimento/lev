import {
  convidaveis, diferencaDeConvites, MAX_RECADO, mudouDiaOuHora, podeCriarCompromisso, podeEditarCompromisso, RESPOSTAS, validarNovoCompromisso,
  type Compromisso, type Membro, type NovoCompromisso, type Resposta,
} from '@/lib/quadro/agenda'
import { destinatariosDoAviso, mudouParaAviso } from '@/lib/muse/avisos-adultos'
import { avisoNovoConvite } from '@/lib/quadro/avisos'
import { aplicarFilhos, convidadosDosFilhos, decidirFilhosNaEdicao, temFilhos, validarFilhos, validarFilhosEParaQuem } from '@/lib/quadro/filhos-compromisso'
import { aplicarParaQuem, convidadosDoParaQuem, ehParaOutro, validarParaQuem, validarParaQuemNaEdicao } from '@/lib/quadro/para-quem'
import type { RespostaAcao } from './personalizacao'
import type { ContextoQuadro } from './quadro-compras'
import { minimoDoCompromisso, type AvisosDoQuadro } from './muse-avisos'
import { semAviso, type Avisar } from './quadro-avisos'

// Agenda do Quadro: criar compromisso com convites, editar, responder o convite e apagar.
// Fala com o banco só pela interface AgendaRepo, para testar sem rede.

export interface AgendaRepo {
  // A família da pessoa e o papel dela (só responde para membro com segundo fator).
  contexto(): Promise<ContextoQuadro | null>
  // Quem divide a família, com nome e papel.
  membros(casaId: string): Promise<Membro[]>
  // Cria o compromisso e os convites juntos; se os convites falham, o compromisso não fica.
  // Devolve o id do compromisso criado (o plano do Muse precisa dele para gravar o custo previsto).
  criar(casaId: string, usuarioId: string, c: NovoCompromisso, convidados: string[], origem?: 'muse' | 'claude'): Promise<string | void>
  // Grava a resposta no convite da própria pessoa. Falso = ela não foi convidada (ou o compromisso não é da casa dela).
  responder(casaId: string, compromissoId: string, usuarioId: string, resposta: Resposta, recado: string | null): Promise<boolean>
  compromissoDaCasa(casaId: string, id: string): Promise<boolean>
  apagar(casaId: string, id: string): Promise<void>
  // O compromisso da casa com quem tem convite hoje; nulo se não existe (ou é de outra casa).
  compromisso(casaId: string, id: string): Promise<{ compromisso: Compromisso; convidados: string[] } | null>
  // Grava a edição em passos que podem se repetir sem estragar: zera as respostas (se pedido), atualiza o compromisso,
  // retira e depois acrescenta convites. Quem continua convidado mantém a resposta.
  editar(casaId: string, id: string, c: NovoCompromisso, convites: { adicionar: string[]; remover: string[]; zerar: boolean }): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const DIA_PASSADO = { ok: false as const, erro: 'Essa data já passou. Escolha hoje ou um dia à frente.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function criarCompromisso(
  r: AgendaRepo,
  usuarioId: string,
  // `soOCriador`: só quem criou fica convidado (plano escondido do Muse). Só o serviço de confirmação passa isso.
  // `paraQuem`: o id de um adulto da casa (docs/passagem-muse-avisos-adultos.md). Com ele, só essa pessoa é convidada e quem criou fica fora.
  // `filhos`: ids de filhos da casa (docs/passagem-compromissos-dos-filhos.md). Com eles o compromisso é só dos adultos, sem convites, e fica de fora do Muse.
  e: Parameters<typeof validarNovoCompromisso>[0] & { convidados?: unknown; soOCriador?: boolean; paraQuem?: unknown; filhos?: unknown },
  // 'muse' ou 'claude' só vêm do serviço que confirma um pedido do Muse ou do Claude (nunca de um pedido do navegador).
  origem?: 'muse' | 'claude',
  // Quem foi convidado recebe o aviso na hora (chave "Casa e família"). Por padrão ninguém é avisado (testes e pedidos do Muse).
  avisar: Avisar = semAviso,
  // Aviso pendente para o Muse de cada adulto convidado (docs/passagem-muse-avisos-adultos.md). Por padrão ninguém; falha nunca derruba a criação.
  avisos?: AvisosDoQuadro,
  // Hoje (AAAA-MM-DD). Quando vem, o dia do compromisso não pode ser anterior (a tela passa; o Muse tem as próprias conferências).
  hoje?: string,
): Promise<RespostaAcao & { id?: string }> {
  const v = validarNovoCompromisso(e)
  if (!v.ok) return v
  if (hoje && v.valor.dia < hoje) return DIA_PASSADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeCriarCompromisso(ctx.papel)) return { ok: false, erro: 'Só os adultos criam compromissos. Para pedir um, use "Pedir permissão".' }

  const membros = await r.membros(ctx.casaId)
  const pq = validarParaQuem(e.paraQuem, membros)
  if (!pq.ok) return pq
  const fh = validarFilhos(e.filhos, membros)
  if (!fh.ok) return fh
  if (fh.valor.length > 0) {
    // O Muse (e o plano escondido dele) nunca cria compromisso de filhos; adulto OU filhos, não os dois.
    if (origem === 'muse' || e.soOCriador === true) return { ok: false, erro: 'O Muse não cria compromissos dos filhos.' }
    if (origem === 'claude') return { ok: false, erro: 'O Claude não cria compromissos dos filhos.' }
    const junto = validarFilhosEParaQuem(fh.valor, pq.valor)
    if (!junto.ok) return junto
    // Ninguém é convidado nem responde Vou / Não vou: o compromisso só aparece na agenda dos adultos (os avisos entram na PR 4).
    const deFilhos = { ...aplicarFilhos(v.valor, fh.valor), filhos: fh.valor }
    const novoId = await r.criar(ctx.casaId, usuarioId, deFilhos, convidadosDosFilhos(fh.valor) ?? [], origem)
    return typeof novoId === 'string' ? { ok: true, id: novoId } : { ok: true }
  }
  // Para si mesmo vale a regra de hoje (nada é gravado); o plano escondido do Muse nunca tem "para quem".
  const paraQuem = e.soOCriador === true || !ehParaOutro(pq.valor, usuarioId) ? null : pq.valor
  const valor = paraQuem ? aplicarParaQuem({ ...v.valor, paraQuem }, paraQuem, usuarioId) : v.valor
  const escolha = paraQuem
    ? { ok: true as const, convidados: convidadosDoParaQuem(paraQuem, usuarioId) ?? [] }
    : escolherConvidados(membros, v.valor, e.convidados, usuarioId, e.soOCriador === true)
  if (!escolha.ok) return escolha
  const id = await r.criar(ctx.casaId, usuarioId, valor, escolha.convidados, origem)
  await avisar(escolha.convidados.filter((u) => u !== usuarioId), avisoNovoConvite(valor))
  if (typeof id === 'string') await avisos?.criado({ casaId: ctx.casaId, compromissoId: id, destinatarios: destinatariosDoAviso({ membros, convidados: escolha.convidados, criador: usuarioId }) })
  return typeof id === 'string' ? { ok: true, id } : { ok: true }
}

// Quem fica convidado, dado o que a pessoa escolheu. Quem criou também responde (decidido pelo Célio em 08/12):
// entra em primeiro lugar, sem repetir. Em "só algumas pessoas" precisa haver ao menos uma outra pessoa.
function escolherConvidados(
  membros: Membro[],
  c: Pick<NovoCompromisso, 'soAdultos' | 'paraTodos'>,
  pedidosBrutos: unknown,
  criador: string | null,
  soOCriador = false,
): { ok: true; convidados: string[] } | { ok: false; erro: string } {
  const possiveis = convidaveis(membros, c.soAdultos)
  // Plano escondido: só quem criou fica convidado, e ele precisa poder ser convidado (adulto da casa).
  if (soOCriador) return criador !== null && possiveis.some((m) => m.userId === criador) ? { ok: true, convidados: [criador] } : { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
  let escolhidos: string[]
  if (c.paraTodos) {
    escolhidos = possiveis.map((m) => m.userId)
  } else {
    const pedidos = Array.isArray(pedidosBrutos) ? pedidosBrutos.filter((x): x is string => typeof x === 'string') : []
    const ids = new Set(possiveis.map((m) => m.userId))
    if (pedidos.some((p) => !ids.has(p))) {
      return { ok: false, erro: c.soAdultos ? 'Compromisso só para adultos não pode convidar filhos.' : 'Alguém da lista não faz parte da família.' }
    }
    escolhidos = pedidos
  }
  const outros = [...new Set(escolhidos.filter((u) => u !== criador))]
  if (!c.paraTodos && outros.length === 0) return { ok: false, erro: 'Escolha quem vai ser convidado.' }
  const criadorFica = criador !== null && possiveis.some((m) => m.userId === criador)
  return { ok: true, convidados: criadorFica ? [criador, ...outros] : outros }
}

// Editar vale para qualquer adulto da casa. O compromisso que se repete muda na série inteira (a regra é uma só).
// As respostas só zeram se o dia ou a hora mudarem; o criador original continua convidado; filho nunca entra em "só adultos".
export async function editarCompromisso(
  r: AgendaRepo,
  e: Parameters<typeof validarNovoCompromisso>[0] & { id: unknown; convidados?: unknown; paraQuem?: unknown; filhos?: unknown },
  avisar: Avisar = semAviso,
  quemEditou?: string,
  avisos?: AvisosDoQuadro,
  hoje?: string,
): Promise<RespostaAcao> {
  if (typeof e.id !== 'string' || !ID.test(e.id)) return { ok: false, erro: 'Pedido inválido.' }
  const v = validarNovoCompromisso(e)
  if (!v.ok) return v
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeEditarCompromisso(ctx.papel)) return { ok: false, erro: 'Só os adultos editam compromissos.' }
  const atual = await r.compromisso(ctx.casaId, e.id)
  if (!atual) return { ok: false, erro: 'Compromisso não encontrado.' }
  // Mudar para um dia que já passou não vale; deixar um compromisso antigo no próprio dia (só editar o texto, por exemplo) continua valendo.
  if (hoje && v.valor.dia < hoje && v.valor.dia !== atual.compromisso.dia) return DIA_PASSADO
  // "Para quem" não muda depois de criado (para trocar, apaga e cria de novo): só vale o mesmo valor, ou nada enviado.
  const paraQuem = atual.compromisso.paraQuem ?? null
  const fixo = validarParaQuemNaEdicao(paraQuem, e.paraQuem)
  if (!fixo.ok) return fixo
  const membros = await r.membros(ctx.casaId)
  // Compromisso de filhos: a lista de filhos pode mudar (sempre com ao menos um); ninguém é convidado e nada vai para o Muse.
  const df = decidirFilhosNaEdicao(atual.compromisso.filhos, e.filhos, membros)
  if (!df.ok) return df
  if (df.valor.length > 0) {
    await r.editar(ctx.casaId, e.id, { ...aplicarFilhos(v.valor, df.valor), filhos: df.valor }, { adicionar: [], remover: [], zerar: false })
    return { ok: true }
  }
  if (paraQuem && !validarParaQuem(paraQuem, membros).ok) return { ok: false, erro: 'Quem recebe este compromisso já não é adulto da família. Apague e crie de novo.' }
  // Com "para quem" ficam só adultos, só essa pessoa convidada e o criador de fora (o criador não volta a ser convidado ao editar).
  const valor = paraQuem ? { ...v.valor, soAdultos: true, paraTodos: false } : v.valor
  const escolha = paraQuem ? { ok: true as const, convidados: [paraQuem] } : escolherConvidados(membros, v.valor, e.convidados, atual.compromisso.criadoPor)
  if (!escolha.ok) return escolha
  const { adicionar, remover } = diferencaDeConvites(atual.convidados, escolha.convidados)
  await r.editar(ctx.casaId, e.id, valor, { adicionar, remover, zerar: mudouDiaOuHora(atual.compromisso, valor) })
  if (avisos) {
    // Quem editou sabe o que fez: não recebe aviso da própria edição.
    const sem = (ids: string[]) => destinatariosDoAviso({ membros, convidados: ids, criador: atual.compromisso.criadoPor }).filter((u) => u !== quemEditou)
    await avisos.editado({ casaId: ctx.casaId, compromissoId: e.id, antes: sem(atual.convidados), depois: sem(escolha.convidados), mudou: mudouParaAviso(atual.compromisso, valor), minimo: minimoDoCompromisso(valor) })
  }
  // Só quem foi acrescentado agora recebe o convite; quem já estava convidado não (o aviso de "mudou o horário" fica para depois).
  await avisar(adicionar.filter((u) => u !== quemEditou), avisoNovoConvite(valor))
  return { ok: true }
}

export async function responderConvite(r: AgendaRepo, usuarioId: string, e: { compromissoId: unknown; resposta: unknown; recado?: unknown }): Promise<RespostaAcao> {
  if (typeof e.compromissoId !== 'string' || !ID.test(e.compromissoId)) return { ok: false, erro: 'Pedido inválido.' }
  const resposta = RESPOSTAS.find((x) => x.id === e.resposta)?.id
  if (!resposta) return { ok: false, erro: 'Escolha Vou, Talvez ou Não vou.' }
  const recado = typeof e.recado === 'string' ? e.recado.trim().replace(/\s+/g, ' ') : ''
  if (recado.length > MAX_RECADO) return { ok: false, erro: `O recado pode ter até ${MAX_RECADO} letras.` }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return { ok: false, erro: 'Esta tela só mostra a agenda. Para responder, use o seu celular.' }
  const gravou = await r.responder(ctx.casaId, e.compromissoId, usuarioId, resposta, recado || null)
  return gravou ? { ok: true } : { ok: false, erro: 'Você não foi convidado para este compromisso.' }
}

export async function apagarCompromisso(r: AgendaRepo, id: unknown, avisos?: AvisosDoQuadro): Promise<RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeCriarCompromisso(ctx.papel)) return { ok: false, erro: 'Só os adultos apagam compromissos.' }
  if (!(await r.compromissoDaCasa(ctx.casaId, id))) return { ok: false, erro: 'Compromisso não encontrado.' }
  // O aviso de cancelamento é gravado ANTES de apagar (depois, a linha perderia o vínculo com o compromisso) e desfeito se a exclusão falhar.
  const atual = avisos ? await r.compromisso(ctx.casaId, id) : null
  // Compromisso de filhos não vai para o Muse: nenhum aviso de cancelamento.
  const cancelamento = avisos && atual && !temFilhos(atual.compromisso) ? await avisos.cancelando({ casaId: ctx.casaId, compromissoId: id, minimo: minimoDoCompromisso(atual.compromisso) }) : null
  try {
    await r.apagar(ctx.casaId, id)
  } catch (erro) {
    await cancelamento?.desfazer()
    throw erro
  }
  await cancelamento?.confirmar()
  return { ok: true }
}
