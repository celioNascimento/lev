import { RETENCAO_PEDIDO_DIAS, compromissoDoPedido, podeDecidirPedido, podeExcluirPelaOrigem, situacaoDoPedido, validarPedidoDeCriar, type DecisaoDoPedido } from '@/lib/muse/agenda-pedidos'
import { podeGerirChaves } from '@/lib/muse/chave'
import { entradaDaConta, pedidoDeContaGuardado } from '@/lib/muse/conta-pedidos'
import { pedidoDeValorGuardado } from '@/lib/muse/conta-valor-pedidos'
import { rotuloDoValor } from '@/lib/muse/pedidos-dono'
import { compromissoDoPlano, custoDoPlano, pedidoDePlanoGuardado, quemVeDoPlano, type QuemVeOPlano } from '@/lib/muse/plano-pedidos'
import { DIAS_DE_FOLGA_DA_DUPLICIDADE, contarGastosParecidos, entradaDoGasto, pedidoDeGastoGuardado, type GastoExistente } from '@/lib/muse/gasto-pedidos'
import { descreverPedido, type CompromissoVisto, type PedidoDoDono, type PedidoNaTela } from '@/lib/muse/pedidos-dono'
import { somarDias } from '@/lib/quadro/agenda'
import { diaLocal } from '@/lib/financas/classificar'
import { pedidoDeAbastecimentoGuardado, pedidoDeKmGuardado, pedidoDeServicoGuardado, pedidoDeVencimentoGuardado, resolverItensDoServico, resolverVencimentoDoPedido, tipoDoGastoDoPedido, type VencimentoDoVeiculo } from '@/lib/muse/veiculo-pedidos'
import { ehUuid } from '@/lib/widget/aparelhos'
import { criarContaAPagar, definirValorDoMes, editarContaAPagar, type ContasAPagarRepo } from './contas-a-pagar'
import { criarLancamento, type ManualRepo } from './manual'
import { salvarCusto, type CustosRepo } from './quadro-custos'
import type { AvisosDoQuadro } from './muse-avisos'
import { apagarCompromisso, criarCompromisso, type AgendaRepo } from './quadro-agenda'
import { semAviso, type Avisar } from './quadro-avisos'
import { resolverPagamento, registrarAbastecimentoPago, type VeiculoGastosRepo } from './veiculo-gastos'
import { registrarLeituraKm, type VeiculoKmRepo } from './veiculo-km'
import { registrarServico, type ManutencaoRepo } from './veiculo-manutencao'
import { renovarVencimento, type VencimentosRepo } from './veiculo-vencimentos'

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
  // Vencimentos do veículo da casa, com `contaAberta` (tem conta a pagar ligada e ela ainda não foi paga). Só para conferir o pedido de vencimento.
  vencimentosDoVeiculo(casaId: string, veiculoId: string): Promise<VencimentoDoVeiculo[]>
}

// Os repositórios de veículo da FAMÍLIA, com a sessão do dono. Os pedidos de veículo gravam pelos mesmos serviços do app.
export type VeiculosDoMuse = { km: VeiculoKmRepo; gastos: VeiculoGastosRepo; manutencao: ManutencaoRepo; vencimentos: VencimentosRepo }

// Gastos já lançados perto de uma data (manuais e de extrato), só para o aviso "Parece já lançado". Lê com a sessão do DONO (RLS), então o que
// está escondido dele (presente oculto) nunca entra na conta. Falha de leitura = sem aviso (nunca derruba a tela).
export interface GastosProximosRepo {
  proximos(casaId: string, de: string, ate: string): Promise<GastoExistente[]>
}

export type QuemDecide = { userId: string; papel: 'adulto' | 'filho' | 'quadro' | null; nivel: 'aal1' | 'aal2' | null; agora: Date }
export type RespostaDeDecisao = { ok: true } | { ok: false; erro: string }

export const ERRO_DECISAO_SEM_PERMISSAO = 'Só adultos, com o código de segurança, podem decidir os pedidos do Muse.'
export const ERRO_DECISAO_NAO_ACHEI = 'Não encontrei este pedido. Atualize a tela e tente de novo.'
export const ERRO_DECISAO_VENCEU = 'Este pedido venceu. Peça para propor de novo.'
export const ERRO_DECISAO_JA_DECIDIDO = 'Este pedido já foi decidido.'
export const ERRO_DECISAO_OUTRA_CASA = 'Este pedido é de outra família. Recuse-o.'
export const ERRO_DECISAO_FALHA = 'Não foi possível concluir agora. Tente de novo em instantes.'
export const ERRO_DECISAO_QUEM_VE = 'Escolha quem vê o plano: só você ou os dois adultos.'
export const ERRO_DECISAO_VEICULO_SUMIU = 'Este veículo já não existe ou foi arquivado. Recuse o pedido.'
export const ERRO_DECISAO_SUMIU = 'Este compromisso já não existe ou não foi criado pelo Muse. Recuse o pedido.'
export const ERRO_DECISAO_SUMIU_CLAUDE = 'Este compromisso já não existe ou não foi criado pelo Claude. Recuse o pedido.'
export const ERRO_DECISAO_CONTA_SUMIU = 'Esta conta já não existe. Recuse o pedido.'
export const ERRO_DECISAO_MES_PAGO = 'Esta conta já foi paga neste mês. Recuse o pedido.'
export const erroDoValorQueMudou = (atual: number): string => `O valor desta conta mudou depois do pedido (agora ${rotuloDoValor(atual)}). Recuse e peça de novo.`

// Retenção: pedido decidido ou vencido some depois de RETENCAO_PEDIDO_DIAS. Nunca derruba quem chama.
export async function limparPedidosAntigos(repo: DecisoesRepo, userId: string, agora: Date): Promise<void> {
  const antesDe = new Date(agora.getTime() - RETENCAO_PEDIDO_DIAS * 24 * 60 * 60 * 1000).toISOString()
  await repo.apagarAntigos(userId, antesDe).catch(() => {})
}

// Quantos pedidos esperam decisão (para o número no ☰ e em Configurações). Falha de leitura = zero: nunca derruba a tela.
export async function contarPedidosPendentes(repo: DecisoesRepo, userId: string, agora: Date): Promise<number> {
  try {
    return (await repo.pendentes(userId, agora)).length
  } catch {
    return 0
  }
}

// Os pedidos pendentes já com o texto da tela. Para pedido de excluir, lê o compromisso (falha de leitura vira "não existe").
export async function pedidosPendentesDoDono(repo: DecisoesRepo, userId: string, agora: Date, gastos?: GastosProximosRepo): Promise<PedidoNaTela[]> {
  const pedidos = await repo.pendentes(userId, agora)
  return Promise.all(
    pedidos.map(async (p) => {
      const compromisso = p.acao === 'excluir' && p.compromissoId ? await repo.compromisso(p.casaId, p.compromissoId).catch(() => null) : null
      return descreverPedido(p, compromisso, agora, await gastosParecidosDoPedido(gastos, p, agora))
    }),
  )
}

// Quantos gastos já lançados parecem ser o mesmo do pedido (mesmo valor, até 3 dias de diferença). Só avisa; nunca bloqueia.
// Vale para o pedido de gasto e para os de veículo que trazem valor (abastecimento, serviço e vencimento; o gasto do vencimento entra no dia em que se confirma).
async function gastosParecidosDoPedido(gastos: GastosProximosRepo | undefined, p: PedidoDoDono, agora: Date): Promise<number> {
  if (!gastos || p.valor === null) return 0
  const dia = p.acao === 'gasto' || p.acao === 'abastecimento' || p.acao === 'servico' ? p.dia : p.acao === 'vencimento' ? diaLocal(agora.toISOString()) : null
  if (!dia) return 0
  try {
    const existentes = await gastos.proximos(p.casaId, somarDias(dia, -DIAS_DE_FOLGA_DA_DUPLICIDADE), somarDias(dia, DIAS_DE_FOLGA_DA_DUPLICIDADE))
    return contarGastosParecidos({ valor: p.valor, data: dia }, existentes)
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

const recusar = (erro: string): { ok: false; erro: string } => ({ ok: false, erro: `${erro} Recuse este pedido.` })

// Pedidos de veículo (docs/passagem-muse-veiculos-escrita.md, PR 3). Confere TUDO antes de gravar qualquer coisa e devolve o que executar.
// O veículo vem do id guardado no pedido (nunca do corpo do Muse); precisa ser da casa do pedido, enxergado pela sessão do dono (RLS) e estar ativo.
// Cada regra de validação roda de novo aqui (o pedido vale 24 h). Com valor, o gasto nasce em dinheiro pelo mesmo serviço do app, e se o passo seguinte falhar ele é desfeito.
async function prepararPedidoDeVeiculo(
  repo: DecisoesRepo,
  p: PedidoDoDono,
  veic: VeiculosDoMuse | undefined,
  manual: ManualRepo,
  hoje: string,
): Promise<{ ok: true; executar: () => Promise<RespostaDeDecisao> } | { ok: false; erro: string }> {
  if (!veic) return { ok: false, erro: ERRO_DECISAO_FALHA }
  const casaDoVeiculo = await veic.km.obterCasaId()
  if (!casaDoVeiculo) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  if (casaDoVeiculo !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
  const veiculoId = p.veiculoId
  if (!veiculoId) return { ok: false, erro: ERRO_DECISAO_VEICULO_SUMIU }
  const daPessoa = await veic.km.veiculoDaPessoa(veiculoId)
  if (!daPessoa) return { ok: false, erro: ERRO_DECISAO_VEICULO_SUMIU }
  if (daPessoa.casaId !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
  const veiculo = await veic.gastos.veiculo(veiculoId)
  if (!veiculo || veiculo.arquivado) return { ok: false, erro: ERRO_DECISAO_VEICULO_SUMIU }
  const apelido = p.apelido ?? veiculo.apelido
  const casaId = p.casaId

  if (p.acao === 'km') {
    const v = pedidoDeKmGuardado({ apelido, km: p.km ?? null, dia: p.dia }, hoje)
    if (!v.ok) return recusar(v.erro)
    return { ok: true, executar: () => registrarLeituraKm(veic.km, { veiculoId, data: v.valor.data, km: v.valor.km }, hoje) }
  }

  if (p.acao === 'abastecimento') {
    const unidade = daPessoa.combustivel === 'eletrico' ? 'kWh' : 'L'
    const v = pedidoDeAbastecimentoGuardado({ apelido, dia: p.dia, quantidade: p.quantidade ?? null, km: p.km ?? null, tanqueCheio: p.tanqueCheio ?? null, valor: p.valor }, hoje, unidade)
    if (!v.ok) return recusar(v.erro)
    const a = v.valor
    const pagamento = a.valor === null ? ({ forma: 'nenhum' } as const) : ({ forma: 'dinheiro', valor: a.valor } as const)
    return { ok: true, executar: () => registrarAbastecimentoPago(veic.km, veic.gastos, manual, { veiculoId, data: a.data, quantidade: a.quantidade, km: a.km, tanqueCheio: a.tanqueCheio, pagamento }, hoje) }
  }

  if (p.acao === 'servico') {
    const v = pedidoDeServicoGuardado({ apelido, dia: p.dia, km: p.km ?? null, itens: p.itens ?? null, valor: p.valor }, hoje)
    if (!v.ok) return recusar(v.erro)
    const planos = await veic.manutencao.planos(veiculoId)
    const itens = resolverItensDoServico(v.valor.itens, planos.map((x) => ({ id: x.id, nome: x.nome })))
    if (!itens.ok) return recusar(itens.erro)
    const s = v.valor
    const pagamento = s.valor === null ? ({ forma: 'nenhum' } as const) : ({ forma: 'dinheiro', valor: s.valor } as const)
    return {
      ok: true,
      executar: () => registrarServico({ km: veic.km, manutencao: veic.manutencao, gastos: veic.gastos, manual }, { veiculoId, data: s.data, km: s.km, planoIds: itens.valor.planoIds, avulso: itens.valor.avulso, pagamento }, hoje),
    }
  }

  // Vencimento pago = renovar para a nova data (e, com valor, lançar o gasto em dinheiro com o tipo do vencimento).
  const v = pedidoDeVencimentoGuardado({ apelido, tipoVencimento: p.tipoVencimento ?? null, titulo: p.titulo, dia: p.dia, valor: p.valor })
  if (!v.ok) return recusar(v.erro)
  const venc = resolverVencimentoDoPedido(v.valor, await repo.vencimentosDoVeiculo(casaId, veiculoId))
  if (!venc.ok) return recusar(venc.erro)
  const novaData = v.valor.novaData
  const valor = v.valor.valor
  const tipoDoGasto = tipoDoGastoDoPedido('vencimento', v.valor.tipo)
  return {
    ok: true,
    executar: async () => {
      // O gasto vem primeiro: se renovar falhar, ele é desfeito. Ao contrário, renovar não teria como voltar atrás.
      let desfazer: () => Promise<void> = async () => undefined
      if (valor !== null && tipoDoGasto) {
        const pago = await resolverPagamento(veic.gastos, manual, { casaId, veiculoId, apelido, tipo: tipoDoGasto, dia: hoje, pagamento: { forma: 'dinheiro', valor } })
        if (!pago.ok) return pago
        desfazer = pago.desfazer
      }
      let r: RespostaDeDecisao
      try {
        r = await renovarVencimento(veic.vencimentos, { id: venc.valor.id, novaData })
      } catch (e) {
        await desfazer().catch(() => undefined)
        throw e
      }
      if (!r.ok) await desfazer().catch(() => undefined)
      return r
    },
  }
}

// Novo valor de uma conta que já existe (só o Claude; docs/passagem-contas-valor-do-mes.md, PR 2). Confere tudo antes de gravar e devolve o que executar.
// A conta é lida com a sessão do dono (RLS), na casa do pedido. Se o valor que vale hoje não for mais o do pedido (alguém mudou a conta depois),
// ou se o mês já foi pago, o pedido não aplica: o dono recusa e o Claude pede de novo, com o valor certo.
// "mes" grava pelo mesmo serviço de "Valor deste mês"; "conta" muda só o valor estimado pelo mesmo serviço de "Editar conta" (nome e categoria ficam).
async function prepararPedidoDeValor(contas: ContasAPagarRepo, p: PedidoDoDono, hoje: string): Promise<{ ok: true; executar: () => Promise<RespostaDeDecisao> } | { ok: false; erro: string }> {
  const v = pedidoDeValorGuardado({ contaId: p.contaId ?? null, competencia: p.competencia ?? null, alcance: p.alcance ?? null, valor: p.valor, valorAnterior: p.valorAnterior ?? null, titulo: p.titulo })
  if (!v.ok) return recusar(v.erro)
  const pedido = v.valor
  const casaDasContas = await contas.obterCasaId()
  if (!casaDasContas) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  if (casaDasContas !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
  const conta = await contas.conta(pedido.contaId)
  if (!conta || conta.casaId !== p.casaId) return { ok: false, erro: ERRO_DECISAO_CONTA_SUMIU }
  if (pedido.alcance === 'conta') {
    if (conta.valorEstimado !== pedido.valorAnterior) return { ok: false, erro: erroDoValorQueMudou(conta.valorEstimado) }
    return { ok: true, executar: () => editarContaAPagar(contas, { id: conta.id, nome: conta.nome, grupo: conta.grupo, sub: conta.sub, valorEstimado: pedido.valor }) }
  }
  const competencia = pedido.competencia as string
  if (await contas.pagamento(conta.id, competencia)) return { ok: false, erro: ERRO_DECISAO_MES_PAGO }
  const atual = (await contas.valorDoMes(conta.id, competencia)) ?? conta.valorEstimado
  if (atual !== pedido.valorAnterior) return { ok: false, erro: erroDoValorQueMudou(atual) }
  return { ok: true, executar: () => definirValorDoMes(contas, { contaId: conta.id, competencia, valor: pedido.valor }, hoje) }
}

// `hoje` é AAAA-MM-DD no fuso da família. Ordem: confere tudo, grava a decisão (só um chamado ganha), cria ou apaga como o dono e,
// se isso falhar, devolve o pedido a pendente para ele poder tentar de novo.
// `avisar`: os convidados do compromisso criado são avisados na hora (decisão do Célio, 13/12), como num convite criado no app; por padrão ninguém.
// `contas` é o repositório de contas a pagar da FAMÍLIA, com a sessão do dono: o pedido de conta vira conta avulsa pelo mesmo serviço do app.
// `plano` (só no pedido de plano): `custos` grava o custo previsto com a sessão do dono e `quemVe` é a escolha dele ("so_eu" ou "adultos"; qualquer outra coisa vira "so_eu").
// `veiculos` (só nos pedidos de km, abastecimento, serviço e vencimento): os repositórios de veículo da FAMÍLIA com a sessão do dono; o pedido grava pelos serviços do app.
// `manual` é o repositório de lançamentos manuais da FAMÍLIA, com a sessão do dono: o pedido de gasto vira gasto manual (em dinheiro/débito) pelo mesmo serviço do app.
export async function confirmarPedidoDoMuse(repo: DecisoesRepo, agenda: AgendaRepo, contas: ContasAPagarRepo, manual: ManualRepo, q: QuemDecide, id: unknown, hoje: string, avisar: Avisar = semAviso, plano?: { custos: CustosRepo; quemVe: unknown }, veiculos?: VeiculosDoMuse, avisos?: AvisosDoQuadro): Promise<RespostaDeDecisao> {
  const p = await carregar(repo, q, id)
  if (falhou(p)) return p

  // Quem pediu (Muse ou Claude): marca o compromisso criado e decide o que pode ser excluído.
  const origem = p.origem ?? 'muse'
  const contexto = await agenda.contexto()
  if (!contexto) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
  if (contexto.casaId !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }

  // O pedido é conferido de novo aqui: o que o banco guardou não é tratado como já validado.
  let executar: () => Promise<RespostaDeDecisao>
  if (p.acao === 'km' || p.acao === 'abastecimento' || p.acao === 'servico' || p.acao === 'vencimento') {
    const preparado = await prepararPedidoDeVeiculo(repo, p, veiculos, manual, hoje)
    if (!preparado.ok) return preparado
    executar = preparado.executar
  } else if (p.acao === 'criar') {
    const v = validarPedidoDeCriar({ titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local }, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    executar = () => criarCompromisso(agenda, q.userId, compromissoDoPedido(v.valor), origem, avisar, avisos)
  } else if (p.acao === 'plano') {
    const v = pedidoDePlanoGuardado(p, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    if (!plano) return { ok: false, erro: ERRO_DECISAO_QUEM_VE }
    const quemVe: QuemVeOPlano = quemVeDoPlano(plano.quemVe)
    const custo = custoDoPlano(v.valor)
    // Cria o compromisso e, em seguida, o custo previsto. Se o custo falhar, o compromisso recém-criado é apagado (nada fica pela metade).
    executar = async () => {
      const criado = await criarCompromisso(agenda, q.userId, compromissoDoPlano(v.valor, quemVe), origem, avisar, avisos)
      if (!criado.ok) return criado
      const compromissoId = criado.id
      if (!compromissoId) return { ok: false, erro: ERRO_DECISAO_FALHA }
      const gravado = await salvarCusto(plano.custos, { compromissoId, valor: custo.valor, categoria: custo.categoria }).catch(() => null)
      if (gravado && gravado.ok) return { ok: true }
      await apagarCompromisso(agenda, compromissoId, avisos).catch(() => {})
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
  } else if (p.acao === 'valor_conta') {
    const preparado = await prepararPedidoDeValor(contas, p, hoje)
    if (!preparado.ok) return preparado
    executar = preparado.executar
  } else if (p.acao === 'conta') {
    const v = pedidoDeContaGuardado(p, hoje)
    if (!v.ok) return { ok: false, erro: `${v.erro} Recuse este pedido.` }
    // A conta só é criada na casa do pedido, e só se a sessão do dono enxerga essa mesma casa.
    const casaDasContas = await contas.obterCasaId()
    if (!casaDasContas) return { ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO }
    if (casaDasContas !== p.casaId) return { ok: false, erro: ERRO_DECISAO_OUTRA_CASA }
    executar = () => criarContaAPagar(contas, entradaDaConta(v.valor), hoje)
  } else {
    const sumiu = origem === 'claude' ? ERRO_DECISAO_SUMIU_CLAUDE : ERRO_DECISAO_SUMIU
    const compromissoId = p.compromissoId
    if (!compromissoId) return { ok: false, erro: sumiu }
    const alvo = await repo.compromisso(p.casaId, compromissoId)
    if (!alvo || !podeExcluirPelaOrigem(alvo, origem)) return { ok: false, erro: sumiu }
    executar = () => apagarCompromisso(agenda, compromissoId, avisos)
  }

  if (!(await repo.marcar(p.id, q.userId, 'confirmado', q.agora))) return { ok: false, erro: ERRO_DECISAO_JA_DECIDIDO }
  try {
    const r = await executar()
    if (r.ok) return { ok: true }
    await repo.desfazer(p.id, q.userId).catch(() => {})
    return r
  } catch (e) {
    console.error('Falha ao confirmar o pedido:', e instanceof Error ? e.message : 'erro desconhecido')
    await repo.desfazer(p.id, q.userId).catch(() => {})
    return { ok: false, erro: ERRO_DECISAO_FALHA }
  }
}
