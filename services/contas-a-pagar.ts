import {
  ocorreEm, validarDiaDoPagamento, validarMesDeEncerramento, validarNovaConta, validarValorDoMes,
  type ContaAPagar, type NovaConta, type PagamentoConta,
} from '@/lib/financas/contas-a-pagar'
import { modoDaConta, type TipoDoLancamento } from '@/lib/financas/contas-a-pagar-da-saida'
import { dataParaISO, validarNomeConta, valorGravado } from '@/lib/financas/manual'
import { mesValido } from '@/lib/financas/periodo'
import { validarGrupo, validarSub, validarValor } from '@/lib/financas/validar'
import type { ManualRepo } from './manual'
import type { RespostaAcao } from './personalizacao'

// Contas a pagar: cadastro, marcar como paga (pelo banco ou em dinheiro), desmarcar, encerrar e excluir.
// Fala com o banco só pelas interfaces ContasAPagarRepo e ManualRepo, para testar sem rede.
// "Pago pelo banco" só marca (o extrato é a fonte da verdade); "pago em dinheiro" também cria o gasto manual.

export type ContaDoBanco = ContaAPagar & { casaId: string }

export interface ContasAPagarRepo {
  // Casa de quem está logado (só responde para membro com segundo fator).
  obterCasaId(): Promise<string | null>
  // Conta visível para a pessoa (RLS); vazio se não existe.
  conta(id: string): Promise<ContaDoBanco | null>
  // Devolve o id da conta criada.
  criar(casaId: string, nova: NovaConta): Promise<string>
  editar(id: string, campos: { nome: string; grupo: string; sub: string | null; valorEstimado: number }): Promise<void>
  // Último mês (inclusive) em que a conta vale.
  encerrar(id: string, fim: string): Promise<void>
  // Apaga a conta e os pagamentos dela. Gastos manuais já lançados ficam.
  excluir(id: string): Promise<void>
  pagamento(contaId: string, competencia: string): Promise<PagamentoConta | null>
  salvarPagamento(casaId: string, p: PagamentoConta): Promise<void>
  apagarPagamento(contaId: string, competencia: string): Promise<void>
  // A conta manual (corrente) onde o gasto em dinheiro cai: a escolhida, se for da casa; senão a primeira; se não há, cria "Dinheiro".
  contaDinheiro(casaId: string, preferidaId: string | null): Promise<string>
  // Saída de conta corrente que veio do banco (ou do extrato importado), visível para a pessoa (RLS); vazio se não for isso.
  saidaDoExtrato(transacaoId: string): Promise<{ valor: number; dia: string } | null>
  // Essa movimentação já pertence a algum pagamento?
  transacaoJaLigada(transacaoId: string): Promise<boolean>
  // Troca um pagamento em dinheiro pelo do extrato: passa a "banco", com o valor e o dia da saída e o vínculo com ela.
  trocarPorExtrato(contaId: string, competencia: string, p: { valorReal: number; pagoEm: string; transacaoId: string }): Promise<void>
  // Saída de conta corrente, gasto manual ou compra do cartão, visível para a pessoa (RLS); vazio se for entrada ou não existir.
  lancamentoDaSaida(transacaoId: string): Promise<{ id: string; tipo: TipoDoLancamento; valor: number; dia: string; casaId: string } | null>
  // Esse lançamento já originou uma conta a pagar (modelo ou "No cartão")?
  origemJaUsada(transacaoId: string): Promise<boolean>
  // Guarda que a pessoa disse "não é essa" para a sugestão (não pergunta de novo).
  recusar(casaId: string, contaId: string, competencia: string, transacaoId: string): Promise<void>
  // Valor ajustado de um mês ("Valor deste mês"); nulo se o mês vale o estimado.
  valorDoMes(contaId: string, competencia: string): Promise<number | null>
  // Grava (ou troca) o valor ajustado do mês.
  salvarValorDoMes(casaId: string, contaId: string, competencia: string, valor: number): Promise<void>
  // Apaga o ajuste: o mês volta a valer o estimado da conta.
  apagarValorDoMes(contaId: string, competencia: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ACHADA: RespostaAcao = { ok: false, erro: 'Conta não encontrada.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar conta a pagar:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// A conta existe, é da casa de quem está logado e ainda é dela (o cliente de serviço não passa por RLS, então conferimos aqui).
async function contaDaCasa(repo: ContasAPagarRepo, id: unknown): Promise<{ casaId: string; conta: ContaDoBanco } | RespostaAcao> {
  if (!idValido(id)) return NAO_ACHADA
  const casaId = await repo.obterCasaId()
  if (!casaId) return NAO_AUTORIZADO
  const conta = await repo.conta(id)
  if (!conta || conta.casaId !== casaId) return NAO_ACHADA
  return { casaId, conta }
}

const ehResposta = (v: { casaId: string; conta: ContaDoBanco } | RespostaAcao): v is RespostaAcao => 'ok' in v

export function criarContaAPagar(repo: ContasAPagarRepo, e: Parameters<typeof validarNovaConta>[0], hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = validarNovaConta(e, hoje)
    if (!v.ok) return v
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.criar(casaId, v.valor)
    return { ok: true }
  })
}

type EntradaDaSaida = Parameters<typeof validarNovaConta>[0] & { transacaoId: unknown }

// "É uma conta a pagar?": cria a conta a partir de uma saída do extrato, de uma compra do cartão ou de um gasto manual.
// O tipo, o valor e o dia vêm do banco, nunca do navegador. O que acontece depende do lançamento (ver lib contas-a-pagar-da-saida):
//  - corrente ou manual do mês atual: a conta nasce já paga, ligada ao lançamento (forma 'banco': o lançamento está no extrato; o gasto manual NÃO é apagado ao desmarcar);
//  - corrente ou manual de mês anterior: só modelo, a conta começa no mês atual e o lançamento fica guardado como origem;
//  - cartão: a conta nasce "No cartão" (fora das somas e dos avisos).
export function criarContaDaSaida(repo: ContasAPagarRepo, e: EntradaDaSaida, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const l = await repo.lancamentoDaSaida(e.transacaoId)
    if (!l) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (l.casaId !== casaId) return { ok: false, erro: 'Esta movimentação é de outro espaço. Escolha o espaço dela (Meu ou Família) e tente de novo.' }
    if ((await repo.transacaoJaLigada(l.id)) || (await repo.origemJaUsada(l.id))) return { ok: false, erro: 'Esta movimentação já virou uma conta a pagar.' }

    const modo = modoDaConta(l, hoje)
    if (modo !== 'paga' && e.recorrencia === 'avulsa') return { ok: false, erro: 'Para uma saída de outro mês ou do cartão, escolha mensal ou anual.' }
    const v = validarNovaConta(e, hoje)
    if (!v.ok) return v
    const competencia = l.dia.slice(0, 7)
    const nova: NovaConta = { ...v.valor, noCartao: modo === 'no_cartao', transacaoOrigemId: modo === 'paga' ? null : l.id }
    // Para virar o pagamento de um mês, a conta tem de vencer nesse mês (ex.: anual em outro mês não serve).
    if (modo === 'paga' && !ocorreEm({ id: '', ...nova, fim: null }, competencia)) return { ok: false, erro: 'Para a conta já nascer paga, o vencimento tem de ser no mês deste lançamento.' }

    const id = await repo.criar(casaId, nova)
    if (modo === 'paga') {
      try {
        await repo.salvarPagamento(casaId, { contaId: id, competencia, valorReal: l.valor, pagoEm: l.dia, forma: 'banco', transacaoId: l.id })
      } catch (erro) {
        // Não deixa uma conta solta, sem o pagamento que a pessoa pediu.
        await repo.excluir(id).catch(() => undefined)
        throw erro
      }
    }
    return { ok: true }
  })
}

export function editarContaAPagar(repo: ContasAPagarRepo, e: { id: unknown; nome: unknown; grupo: unknown; sub?: unknown; valorEstimado: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarNomeConta(e.nome)
    if (!nome.ok) return nome
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const sub = validarSub(e.sub)
    if (!sub.ok) return sub
    const valor = validarValor(e.valorEstimado)
    if (!valor.ok) return valor
    const achada = await contaDaCasa(repo, e.id)
    if (ehResposta(achada)) return achada
    await repo.editar(achada.conta.id, { nome: nome.valor, grupo: grupo.valor, sub: sub.valor, valorEstimado: valor.valor })
    return { ok: true }
  })
}

// "Valor deste mês": muda só o valor esperado de um mês (ex.: a fatura da luz chegou), sem mexer no estimado da conta.
// Valor igual ao estimado apaga o ajuste. `voltarAoEstimado` faz o mesmo direto.
export function definirValorDoMes(repo: ContasAPagarRepo, e: { contaId: unknown; competencia: unknown; valor: unknown }, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const { casaId, conta } = achada
    const paga = mesValido(e.competencia) ? (await repo.pagamento(conta.id, e.competencia)) !== null : false
    const v = validarValorDoMes(conta, e.competencia, e.valor, { paga, hoje })
    if (!v.ok) return v
    const competencia = e.competencia as string
    if (v.valor.acao === 'apagar') await repo.apagarValorDoMes(conta.id, competencia)
    else await repo.salvarValorDoMes(casaId, conta.id, competencia, v.valor.valor)
    return { ok: true }
  })
}

export function voltarAoEstimado(repo: ContasAPagarRepo, e: { contaId: unknown; competencia: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    await repo.apagarValorDoMes(achada.conta.id, e.competencia)
    return { ok: true }
  })
}

// Encerra a partir de um mês: os meses anteriores continuam no histórico e dali em diante a conta não nasce mais.
export function encerrarContaAPagar(repo: ContasAPagarRepo, e: { id: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const achada = await contaDaCasa(repo, e.id)
    if (ehResposta(achada)) return achada
    if (achada.conta.recorrencia === 'avulsa') return { ok: false, erro: 'Conta avulsa não se encerra. Exclua a conta, se não vale mais.' }
    const fim = validarMesDeEncerramento(e.mes, achada.conta)
    if (!fim.ok) return fim
    await repo.encerrar(achada.conta.id, fim.valor)
    return { ok: true }
  })
}

export function excluirContaAPagar(repo: ContasAPagarRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    const achada = await contaDaCasa(repo, id)
    if (ehResposta(achada)) return achada
    await repo.excluir(achada.conta.id)
    return { ok: true }
  })
}

type EntradaPagamento = { contaId: unknown; competencia: unknown; valorReal?: unknown; forma: unknown; pagoEm?: unknown; contaManualId?: unknown }

export function marcarContaPaga(repo: ContasAPagarRepo, manual: ManualRepo, e: EntradaPagamento, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    if (e.forma !== 'banco' && e.forma !== 'dinheiro') return { ok: false, erro: 'Escolha como foi pago: pelo banco ou em dinheiro.' }
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    const dia = validarDiaDoPagamento(e.pagoEm, hoje)
    if (!dia.ok) return dia
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const { casaId, conta } = achada
    if (!ocorreEm(conta, e.competencia)) return { ok: false, erro: 'Essa conta não vence nesse mês.' }
    // Valor em branco vale o valor do mês (o ajustado, se houver; senão o estimado).
    const emBranco = e.valorReal === undefined || e.valorReal === null || e.valorReal === ''
    const real = emBranco ? ({ ok: true, valor: (await repo.valorDoMes(conta.id, e.competencia)) ?? conta.valorEstimado } as const) : validarValor(e.valorReal)
    if (!real.ok) return real
    if (await repo.pagamento(conta.id, e.competencia)) return { ok: false, erro: 'Esta conta já está marcada como paga neste mês.' }

    let transacaoId: string | null = null
    if (e.forma === 'dinheiro') {
      const preferida = idValido(e.contaManualId) ? e.contaManualId : null
      const contaManualId = await repo.contaDinheiro(casaId, preferida)
      const { valor, tipo } = valorGravado('BANK', 'gasto', real.valor)
      transacaoId = await manual.criarLancamento(casaId, { contaId: contaManualId, descricao: conta.nome, valor, tipo, dataISO: dataParaISO(dia.valor) })
      try {
        await manual.salvarRegraTransacao(casaId, transacaoId, conta.grupo, conta.sub)
      } catch (erro) {
        // Não deixa um gasto solto, sem categoria, se a categoria não gravar.
        await manual.apagarLancamento(transacaoId).catch(() => undefined)
        throw erro
      }
    }
    try {
      await repo.salvarPagamento(casaId, { contaId: conta.id, competencia: e.competencia, valorReal: real.valor, pagoEm: dia.valor, forma: e.forma, transacaoId })
    } catch (erro) {
      if (transacaoId) {
        await manual.apagarRegraTransacao(transacaoId).catch(() => undefined)
        await manual.apagarLancamento(transacaoId).catch(() => undefined)
      }
      throw erro
    }
    return { ok: true }
  })
}

// Tira a marca de paga. Se o pagamento foi em dinheiro, o gasto manual que o Levia criou também é apagado.
export function desmarcarContaPaga(repo: ContasAPagarRepo, manual: ManualRepo, e: { contaId: unknown; competencia: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const pagamento = await repo.pagamento(achada.conta.id, e.competencia)
    if (!pagamento) return { ok: true }
    await repo.apagarPagamento(achada.conta.id, e.competencia)
    // Só o gasto que o Levia criou ao pagar em dinheiro é apagado. Um gasto manual que a pessoa já tinha e ligou à conta (forma 'banco') fica.
    if (pagamento.forma === 'dinheiro' && pagamento.transacaoId && (await manual.lancamentoManual(pagamento.transacaoId))) {
      await manual.apagarRegraTransacao(pagamento.transacaoId)
      await manual.apagarLancamento(pagamento.transacaoId)
    }
    return { ok: true }
  })
}

type EntradaExtrato = { contaId: unknown; competencia: unknown; transacaoId: unknown }

// "Vincular a um lançamento": a pessoa escolhe à mão uma saída do extrato para a conta.
//  - Conta ainda aberta: marca como paga pelo banco, com o valor e o dia da saída.
//  - Conta já paga pelo banco, mas sem ligação: liga ao extrato e o valor real e o dia passam a ser os da saída.
//  - Conta paga em dinheiro: não se vincula à mão (o gasto manual já existe); o Levia avisa quando o extrato trouxer a saída igual.
export function vincularAoExtrato(repo: ContasAPagarRepo, e: EntradaExtrato): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const { casaId, conta } = achada
    if (!ocorreEm(conta, e.competencia)) return { ok: false, erro: 'Essa conta não vence nesse mês.' }
    const pagamento = await repo.pagamento(conta.id, e.competencia)
    if (pagamento?.forma === 'dinheiro') return { ok: false, erro: 'Esta conta foi paga em dinheiro. Quando o extrato trouxer a saída igual, o Levia pergunta se é o mesmo pagamento.' }
    if (pagamento?.transacaoId) return { ok: false, erro: 'Esta conta já está ligada a uma movimentação do extrato.' }
    const saida = await repo.saidaDoExtrato(e.transacaoId)
    if (!saida) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (await repo.transacaoJaLigada(e.transacaoId)) return { ok: false, erro: 'Essa movimentação já está ligada a outro pagamento.' }
    if (pagamento) await repo.trocarPorExtrato(conta.id, e.competencia, { valorReal: saida.valor, pagoEm: saida.dia, transacaoId: e.transacaoId })
    else await repo.salvarPagamento(casaId, { contaId: conta.id, competencia: e.competencia, valorReal: saida.valor, pagoEm: saida.dia, forma: 'banco', transacaoId: e.transacaoId })
    return { ok: true }
  })
}

// "Parece paga: confirmar?": liga a conta à saída do extrato. O valor real e o dia vêm da própria saída.
export function confirmarPagamentoExtrato(repo: ContasAPagarRepo, e: EntradaExtrato): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const { casaId, conta } = achada
    if (!ocorreEm(conta, e.competencia)) return { ok: false, erro: 'Essa conta não vence nesse mês.' }
    if (await repo.pagamento(conta.id, e.competencia)) return { ok: false, erro: 'Esta conta já está marcada como paga neste mês.' }
    const saida = await repo.saidaDoExtrato(e.transacaoId)
    if (!saida) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (await repo.transacaoJaLigada(e.transacaoId)) return { ok: false, erro: 'Essa movimentação já está ligada a outro pagamento.' }
    await repo.salvarPagamento(casaId, { contaId: conta.id, competencia: e.competencia, valorReal: saida.valor, pagoEm: saida.dia, forma: 'banco', transacaoId: e.transacaoId })
    return { ok: true }
  })
}

// "Não é essa": o Levia não sugere essa saída de novo para essa conta neste mês.
export function recusarSugestao(repo: ContasAPagarRepo, e: EntradaExtrato): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    await repo.recusar(achada.casaId, achada.conta.id, e.competencia, e.transacaoId)
    return { ok: true }
  })
}

// Pagamento em dinheiro que o extrato também trouxe. "É o mesmo": o pagamento passa a ser o do extrato e o gasto manual
// que o Levia criou é apagado (senão o gasto contaria duas vezes). "São dois": mantém os dois e não pergunta de novo.
export function resolverDuplicidade(repo: ContasAPagarRepo, manual: ManualRepo, e: EntradaExtrato & { mesmo: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (e.mesmo !== true && e.mesmo !== false) return { ok: false, erro: 'Escolha uma opção.' }
    if (e.mesmo === false) return recusarSugestao(repo, e)
    if (!mesValido(e.competencia)) return { ok: false, erro: 'Mês inválido.' }
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const achada = await contaDaCasa(repo, e.contaId)
    if (ehResposta(achada)) return achada
    const pagamento = await repo.pagamento(achada.conta.id, e.competencia)
    if (!pagamento || pagamento.forma !== 'dinheiro') return { ok: false, erro: 'Esse pagamento não foi marcado como em dinheiro.' }
    const saida = await repo.saidaDoExtrato(e.transacaoId)
    if (!saida) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (await repo.transacaoJaLigada(e.transacaoId)) return { ok: false, erro: 'Essa movimentação já está ligada a outro pagamento.' }
    await repo.trocarPorExtrato(achada.conta.id, e.competencia, { valorReal: saida.valor, pagoEm: saida.dia, transacaoId: e.transacaoId })
    // O pagamento já aponta para o extrato; se o gasto manual não puder ser apagado agora, a pessoa o apaga pela lista de lançamentos.
    if (pagamento.transacaoId) {
      try {
        if (await manual.lancamentoManual(pagamento.transacaoId)) {
          await manual.apagarRegraTransacao(pagamento.transacaoId)
          await manual.apagarLancamento(pagamento.transacaoId)
        }
      } catch (erro) {
        console.error('falha ao apagar o gasto em dinheiro duplicado:', erro instanceof Error ? erro.message : 'erro desconhecido')
      }
    }
    return { ok: true }
  })
}
