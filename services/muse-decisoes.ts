import { RETENCAO_PEDIDO_DIAS, compromissoDoPedido, podeDecidirPedido, podeExcluirPeloMuse, situacaoDoPedido, validarPedidoDeCriar, type DecisaoDoPedido } from '@/lib/muse/agenda-pedidos'
import { podeGerirChaves } from '@/lib/muse/chave'
import { entradaDaConta, pedidoDeContaGuardado } from '@/lib/muse/conta-pedidos'
import { compromissoDoPlano, custoDoPlano, pedidoDePlanoGuardado, quemVeDoPlano, type QuemVeOPlano } from '@/lib/muse/plano-pedidos'
import { DIAS_DE_FOLGA_DA_DUPLICIDADE, contarGastosParecidos, entradaDoGasto, pedidoDeGastoGuardado, type GastoExistente } from '@/lib/muse/gasto-pedidos'
import { descreverPedido, type CompromissoVisto, type PedidoDoDono, type PedidoNaTela } from '@/lib/muse/pedidos-dono'
import { somarDias } from '@/lib/quadro/agenda'
import { ehUuid } from '@/lib/widget/aparelhos'
import { criarContaAPagar, type ContasAPagarRepo } from './contas-a-pagar'
import { criarLancamento, type ManualRepo } from './manual'
import { salvarCusto, type CustosRepo } from './quadro-custos'
import { apagarCompromisso, criarCompromisso, type AgendaRepo } from './quadro-agenda'
import { semAviso, type Avisar } from './quadro-avisos'

// Confirmar ou recusar os pedidos do Muse (docs/passagem-muse-agenda.md, PR 4).
// Quem cria ou apaga o compromisso é o DONO da chave, com a sessão dele (adulto, senha + código), pelas mesmas funções do Quadro.
// A chave do Muse nunca passa por aqui. O id de quem decide vem sempre da sessão, nunca do pedido.

export interface DecisoesRepo {
  // Pedidos do dono ainda sem decisão e dentro da validade, do mais antigo para o mais novo.
  pendentes(userId: string, agora: Date): Promise<PedidoDoDono[]>
  // Só devolve o pedido se for deste dono.
  porId(userId: string, id: string): Promise<PedidoDoDono | null>
  // Grava a decisão só se o pedido ainda está pendente e válido. Falso = outro chamado chegou primeiro (ou venceu).
  marcar(id: string, userId: string, decisao: DecisaoDoPedido, agora: Date): Promise<boolean>
  // Volta o pedido a pendente (usado quando criar ou apagar falhou depois de marcar).
  desfazer(id: string, userId: string): Promise<void>
  // Apaga os pedidos do dono decididos ou vencidos antes do instante dado (retenção de 30 dias).
  apagarAntigos(userId: string, antesDe: string): Promise<void>
  // O compromisso da casa (nulo se não existe ou é de outra casa).
  compromisso(casaId: string, id: string): Promise<CompromissoVisto | null>
}

// Gastos já lançados perto de uma data (manuais e de extrato), só para o aviso "Parece já lançado". Lê com a sessão do DONO (RLS), então o que
// está escondido dele (presente oculto) nunca entra na conta. Falha de leitura = sem aviso (nunca derruba a tela).
export interface GastosProximosRepo {
  proximos(casaId: string, de: string, ate: string): Promise<GastoExistente[]>
}

export type QuemDecide = { userId: string; papel: 'adulto' | 'filho' | 'quadro' | null; nivel: 'aal1' | 'aal2' | null; agora: Date }
export type RespostaDeDecisao = { ok: true } | { ok: false; erro: string }

export const ERRO_DECISAO_SEM_PERMISSAO = 'Só adultos, com o código de segurança, podem decidir os pedidos do Muse.'
export const ERRO_DECISAO_NAO_ACHEI = 'Não encontrei este pedido. Atualize a tela e tente de novo.'
export const ERRO_DECISAO_VENCEU = 'Este pedido venceu. Peça ao Muse para propor de novo.'
export const ERRO_DECISAO_JA_DECIDIDO = 'Este pedido já foi decidido.'
export const ERRO_DECISAO_OUTRA_CASA = 'Este pedido é de outra família. Recuse-o.'
export const ERRO_DECISAO_FALHA = 'Não foi possível concluir agora. Tente de novo em instantes.'
export const ERRO_DECISAO_QUEM_VE = 'Escolha quem vê o plano: só você ou os dois adultos.'
export const ERRO_DECISAO_VEICULO_EM_BREVE = 'A confirmação dos pedidos de veículo chega na próxima etapa. Por enquanto, recuse este pedido.'
export const ERRO_DECISAO_SUMIU = 'Este compromisso já não existe ou não foi criado pelo Muse. Recuse o pedido.'

// Retenção: pedido decidido ou vencido some depois de RETENCAO_PEDIDO_DIAS. Nunca derruba quem chama.
export async function limparPedidosAntigos(repo: DecisoesRepo, userId: string, agora: Date): Promise<void> {
  const antesDe = new Date(agora.getTime() - RETENCAO_PEDIDO_DIAS * 24 * 60 * 60 * 1000).toISOString()
  await repo.apagarAntigos(userId, antesDe).catch(() => {})
}

// Os pedidos pendentes já com o texto da tela. Para pedido de excluir, lê o compromisso (falha de leitura vira "não existe").
export async function pedidosPendentesDoDono(repo: DecisoesRepo, userId: string, agora: Date, gastos?: GastosProximosRepo): Promise<PedidoNaTela[]> {
  const pedidos = await repo.pendentes(userId, agora)
  return Promise.all(
    pedidos.map(async (p) => {
      const compromisso = p.acao === 'excluir' && p.compromissoId ? await repo.compromisso(p.casaId, p.compromissoId).catch(() => null) : null
      return descreverPedido(p, compromisso, agora, await gastosParecidosDoPedido(gastos, p))
    }),
  )
}

// Quantos gastos já lançados parecem ser o mesmo do pedido (mesmo valor, até 3 dias de diferença). Só avisa; nunca bloqueia.
async function gastosParecidosDoPedido(gastos: GastosProximosRepo | undefined, p: PedidoDoDono): Promise<number> {
  if (!gastos || p.acao !== 'gasto' || !p.dia || p.valor === null) return 0
  try {
    const existentes = await gastos.proximos(p.casaId, somarDias(p.dia, -DIAS_DE_FOLGA_DA_DUPLICIDADE), somarDias(p.dia, DIAS_DE_FOLGA_DA_DUPLICIDADE))
    return contarGastosParecidos({ valor: p.valor, data: p.dia }, existentes)
  } catch {
    return 0
  }
}

export async function listarPedidosDoMuse(repo: DecisoesRepo, q: QuemDecide, gastos?: GastosProximosRepo): Promise<{ ok: true; pedidos: PedidoNaTela[] } | { ok: false; erro: string }> {
  if (!podeGerirChaves(q)) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  return { ok: true, pedidos: await pedidosPendentesDoDono(repo, q.userId, q.agora, gastos) }
}

// Carrega o pedido e confere quem decide. Devolve o pedido ou a resposta de recusa.
async function carregar(repo: DecisoesRepo, q: QuemDecide, id: unknown): Promise<PedidoDoDono | { ok: false; erro: string }> {
  if (!podeGerirChaves(q)) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  if (!ehUuid(id)) return { ok: false, erro: ERRO_DECISAO_NAO_ACHEI }
  const p = await repo.porId(q.userId, id.toLowerCase())
  if (!p) return { ok: false, erro: ERRO_DECISAO_NAO_ACHEI }
  if (!podeDecidirPedido({ pedido: p, userId: q.userId, papel: q.papel, nivel: q.nivel, agora: q.agora })) {
    return { ok: false, erro: situacaoDoPedido(p, q.agora) === 'expirado' ? ERRO_DECISAO_VENCEU : ERRO_DECISAO_JA_DECIDIDO }
  }
  return p
}

const falhou = (x: PedidoDoDono | { ok: false; erro: string }): x is { ok: false; erro: string } => 'ok' in x

export async function recusarPedidoDoMuse(repo: DecisoesRepo, q: QuemDecide, id: unknown): Promise<RespostaDeDecisao> {
  const p = await carregar(repo, q, id)
  if (falhou(p)) return p
  return (await repo.marcar(p.id, q.userId, 'recusado', q.agora)) ? { ok: true } : { ok: false, erro: ERRO_DECISAO_JA_DECIDIDO }
}

// `hoje` é AAAA-MM-DD no fuso da família. Ordem: confere tudo, grava a decisão (só um chamado ganha), cria ou apaga como o dono e,
// se isso falhar, devolve o pedido a pendente para ele poder tentar de novo.
// `avisar`: os convidados do compromisso criado são avisados na hora (decisão do Célio, 13/12), como num convite criado no app; por padrão ninguém.
// `contas` é o repositório de contas a pagar da FAMÍLIA, com a sessão do dono: o pedido de conta vira conta avulsa pelo mesmo serviço do app.
// `plano` (só no pedido de plano): `custos` grava o custo previsto com a sessão do dono e `quemVe` é a escolha dele ("so_eu" ou "adultos"; qualquer outra coisa vira "so_eu").
// `manual` é o repositório de lançamentos manuais da FAMÍLIA, com a sessão do dono: o pedido de gasto vira gasto manual (em dinheiro/débito) pelo mesmo serviço do app.
export async function confirmarPedidoDoMuse(repo: DecisoesRepo, agenda: AgendaRepo, contas: ContasAPagarRepo, manual: ManualRepo, q: QuemDecide, id: unknown, hoje: string, avisar: Avisar = semAviso, plano?: { custos: CustosRepo; quemVe: unknown }): Promise<RespostaDeDecisao> {
  const p = await carregar(repo, q, id)
  if (falhou(p)) return p

  const contexto = await agenda.contexto()
  if (!contexto) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  if (contexto.casaId !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }

  // O pedido é conferido de novo aqui: o que o banco guardou não é tratado como já validado.
  // Pedidos de veículo (km, abastecimento, serviço e vencimento): a tela mostra e deixa recusar; confirmar entra na PR 3 (docs/passagem-muse-veiculos-escrita.md).
  // Aqui nada é gravado e o pedido continua pendente.
  if (p.acao === 'km' || p.acao === 'abastecimento' || p.acao === 'servico' || p.acao === 'vencimento') return { ok: false, erro: ERRO_DECISAO_VEICULO_EM_BREVE }

  let executar: () => Promise<RespostaDeDecisao>
  if (p.acao === 'criar') {
    const v = validarPedidoDeCriar({ titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local }, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    executar = () => criarCompromisso(agenda, q.userId, compromissoDoPedido(v.valor), 'muse', avisar)
  } else if (p.acao === 'plano') {
    const v = pedidoDePlanoGuardado(p, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    if (!plano) return { ok: false, erro: ERRO_DECISAO_QUEM_VE }
    const quemVe: QuemVeOPlano = quemVeDoPlano(plano.quemVe)
    const custo = custoDoPlano(v.valor)
    // Cria o compromisso e, em seguida, o custo previsto. Se o custo falhar, o compromisso recém-criado é apagado (nada fica pela metade).
    executar = async () => {
      const criado = await criarCompromisso(agenda, q.userId, compromissoDoPlano(v.valor, quemVe), 'muse', avisar)
      if (!criado.ok) return criado
      const compromissoId = criado.id
      if (!compromissoId) return { ok: false, erro: ERRO_DECISAO_FALHA }
      const gravado = await salvarCusto(plano.custos, { compromissoId, valor: custo.valor, categoria: custo.categoria }).catch(() => null)
      if (gravado && gravado.ok) return { ok: true }
      await apagarCompromisso(agenda, compromissoId).catch(() => {})
      return gravado ? gravado : { ok: false, erro: ERRO_DECISAO_FALHA }
    }
  } else if (p.acao === 'gasto') {
    const v = pedidoDeGastoGuardado(p, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    // O gasto só é criado na casa do pedido, e só se a sessão do dono enxerga essa mesma casa.
    const casaDosGastos = await manual.obterCasaId()
    if (!casaDosGastos) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
    if (casaDosGastos !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
    // A conta manual de dinheiro/débito é a mesma que o app usa para o gasto em dinheiro (a primeira; se não há nenhuma, nasce "Dinheiro").
    executar = async () => {
      const contaId = await contas.contaDinheiro(casaDosGastos, null)
      const g = entradaDoGasto(v.valor)
      return criarLancamento(manual, { contaId, descricao: g.descricao, valor: g.valor, tipo: g.tipo, data: g.data, grupo: g.grupo, sub: g.sub, nota: g.nota }, hoje)
    }
  } else if (p.acao === 'conta') {
    const v = pedidoDeContaGuardado(p, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    // A conta só é criada na casa do pedido, e só se a sessão do dono enxerga essa mesma casa.
    const casaDasContas = await contas.obterCasaId()
    if (!casaDasContas) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
    if (casaDasContas !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
    executar = () => criarContaAPagar(contas, entradaDaConta(v.valor), hoje)
  } else {
    const compromissoId = p.compromissoId
    if (!compromissoId) return { ok: false, erro: ERRO_DECISAO_SUMIU }
    const alvo = await repo.compromisso(p.casaId, compromissoId)
    if (!alvo || !podeExcluirPeloMuse(alvo)) return { ok: false, erro: ERRO_DECISAO_SUMIU }
    executar = () => apagarCompromisso(agenda, compromissoId)
  }

  if (!(await repo.marcar(p.id, q.userId, 'confirmado', q.agora))) return { ok: false, erro: ERRO_DECISAO_JA_DECIDIDO }
  try {
    const r = await executar()
    if (r.ok) return { ok: true }
    await repo.desfazer(p.id, q.userId).catch(() => {})
    return r
  } catch (e) {
    console.error('Falha ao confirmar o pedido do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    await repo.desfazer(p.id, q.userId).catch(() => {})
    return { ok: false, erro: ERRO_DECISAO_FALHA }
  }
}
