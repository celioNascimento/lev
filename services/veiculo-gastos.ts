import { detectarParcela } from '@/lib/financas/cartao'
import { dataParaISO, valorGravado, validarDataLancamento, validarValor } from '@/lib/financas/manual'
import { chaveParcela } from '@/lib/projetos/gastos'
import { descricaoDoLancamento, ehTipoGasto, GRUPO_VEICULO, subDoLancamento, type TipoGasto } from '@/lib/veiculos/gastos'
import { diaDeHoje } from '@/lib/financas/periodo'
import type { ManualRepo } from './manual'
import type { RespostaAcao } from './personalizacao'
import { ehErroPreparo, prepararAbastecimento, type EntradaAbastecimento, type VeiculoKmRepo } from './veiculo-km'

// Liga o dinheiro ao veículo: marcar uma compra das Contas como "do veículo" (e que tipo de gasto é), lançar um gasto à mão
// (vira lançamento manual em Contas, já marcado) e registrar um abastecimento com o valor. O dinheiro mora num lugar só
// (a transação das Contas): aqui só se grava (ou remove) a marca em veiculo_gastos. Nada altera a movimentação do banco.

export type MarcaGasto = { id: string; veiculoId: string; tipo: TipoGasto; foraDaMedia: boolean }

export type VeiculoGastosRepo = {
  obterCasaId(): Promise<string | null>
  // O veículo existe e a pessoa o enxerga (RLS, já filtrado pelo espaço).
  veiculo(id: string): Promise<{ apelido: string; arquivado: boolean } | null>
  // Movimentação visível para a pessoa (RLS).
  transacao(id: string): Promise<{ descricao: string; valor: number; contaId: string; contaTipo: 'BANK' | 'CREDIT'; parcela: { atual: number; total: number } | null } | null>
  // A compra (ou a compra parcelada, pela chave) já é de um projeto?
  ehDeProjeto(transacaoId: string, chave: string | null): Promise<boolean>
  marcaDaTransacao(transacaoId: string): Promise<MarcaGasto | null>
  marcaDaChave(chave: string): Promise<MarcaGasto | null>
  gasto(id: string): Promise<{ id: string; veiculoId: string; tipo: TipoGasto; transacaoId: string | null } | null>
  // Algum abastecimento já usa este gasto?
  abastecimentoLigado(gastoId: string): Promise<boolean>
  criarMarca(m: { casaId: string; veiculoId: string; tipo: TipoGasto; foraDaMedia: boolean; transacaoId?: string; chave?: string }): Promise<string>
  atualizarMarca(id: string, m: { veiculoId: string; tipo: TipoGasto; foraDaMedia: boolean }): Promise<void>
  apagarMarca(id: string): Promise<void>
  // A conta manual (corrente) onde o gasto em dinheiro cai: a escolhida, se for da casa; senão a primeira; se não há, cria "Dinheiro".
  contaDinheiro(casaId: string, preferidaId: string | null): Promise<string>
}

const NAO_AUTORIZADO = { ok: false as const, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar<T extends RespostaAcao | { ok: false; erro: string }>(f: () => Promise<T>): Promise<T | RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar o gasto do veículo:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export type EntradaMarca = { transacaoId: unknown; veiculoId: unknown; tipo: unknown; foraDaMedia?: unknown; todasParcelas?: unknown }
type ResultadoMarca = { ok: true; gastoId: string } | { ok: false; erro: string }

// Sem 'upsert' (índices únicos parciais): confere se a marca existe, atualiza ou cria.
async function marcarCompra(repo: VeiculoGastosRepo, e: EntradaMarca): Promise<ResultadoMarca> {
  if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
  if (!idValido(e.veiculoId)) return { ok: false, erro: 'Escolha o veículo.' }
  if (!ehTipoGasto(e.tipo)) return { ok: false, erro: 'Escolha o tipo do gasto.' }
  if (e.foraDaMedia !== undefined && typeof e.foraDaMedia !== 'boolean') return { ok: false, erro: 'Escolha se a compra fica fora da média.' }
  const foraDaMedia = e.foraDaMedia === true
  const casaId = await repo.obterCasaId()
  if (!casaId) return { ok: false, erro: NAO_AUTORIZADO.erro }

  const t = await repo.transacao(e.transacaoId)
  if (!t) return { ok: false, erro: 'Compra não encontrada.' }
  // Entrada na conta corrente não é gasto. (No cartão, valor negativo é estorno e pode ser marcado.)
  if (t.contaTipo === 'BANK' && t.valor >= 0) return { ok: false, erro: 'Só dá para marcar compras (saídas).' }
  const veiculo = await repo.veiculo(e.veiculoId)
  if (!veiculo) return { ok: false, erro: 'Veículo não encontrado.' }

  const parcela = t.parcela ?? detectarParcela(t.descricao)
  const chave = chaveParcela({ descricao: t.descricao, parcela, contaId: t.contaId })
  // Uma compra é de um projeto OU de um veículo, nunca dos dois.
  if (await repo.ehDeProjeto(e.transacaoId, chave)) return { ok: false, erro: 'Essa compra já é de um projeto. Tire do projeto antes de ligá-la a um veículo.' }

  const propria = await repo.marcaDaTransacao(e.transacaoId)
  const daChave = chave ? await repo.marcaDaChave(chave) : null
  const existente = e.todasParcelas === true ? daChave : (propria ?? daChave)
  if (!existente && veiculo.arquivado) return { ok: false, erro: 'Esse veículo está arquivado. Desarquive-o para ligar compras a ele.' }

  if (existente) {
    // Trocar de veículo ou deixar de ser combustível soltaria o abastecimento já ligado a este gasto: pede para apagar antes.
    if ((existente.veiculoId !== e.veiculoId || (existente.tipo === 'combustivel' && e.tipo !== 'combustivel')) && (await repo.abastecimentoLigado(existente.id))) {
      return { ok: false, erro: 'Esse gasto está ligado a um abastecimento. Apague o abastecimento antes de trocar o veículo ou o tipo.' }
    }
  }

  if (e.todasParcelas === true) {
    if (!chave) return { ok: false, erro: 'Essa compra não é parcelada.' }
    // A marca própria desta parcela, se houver, sairia na frente da marca da compra: some.
    if (propria) await repo.apagarMarca(propria.id)
    if (daChave) {
      await repo.atualizarMarca(daChave.id, { veiculoId: e.veiculoId, tipo: e.tipo, foraDaMedia })
      return { ok: true, gastoId: daChave.id }
    }
    return { ok: true, gastoId: await repo.criarMarca({ casaId, veiculoId: e.veiculoId, tipo: e.tipo, foraDaMedia, chave }) }
  }
  const atual = propria ?? daChave
  if (atual) {
    await repo.atualizarMarca(atual.id, { veiculoId: e.veiculoId, tipo: e.tipo, foraDaMedia })
    return { ok: true, gastoId: atual.id }
  }
  return { ok: true, gastoId: await repo.criarMarca({ casaId, veiculoId: e.veiculoId, tipo: e.tipo, foraDaMedia, transacaoId: e.transacaoId }) }
}

// Marca uma compra como gasto do veículo. `todasParcelas`: vale para a compra parcelada inteira (as parcelas já lidas e as que chegarem depois).
// Marcar de novo uma compra já marcada atualiza o veículo, o tipo e o "fora da média".
export function marcarCompraVeiculo(repo: VeiculoGastosRepo, e: EntradaMarca): Promise<RespostaAcao> {
  return tentar(async () => {
    const r = await marcarCompra(repo, e)
    return r.ok ? ({ ok: true } as const) : r
  })
}

// Tira a compra do veículo. Se ela valia por ser de uma compra parcelada, a marca da compra inteira sai (vale para todas as parcelas).
// Um abastecimento ligado a ela fica sem valor (volta a "Para completar" se for combustível), mas continua existindo.
export function desmarcarCompraVeiculo(repo: VeiculoGastosRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Compra não encontrada.' }
    const propria = await repo.marcaDaTransacao(e.transacaoId)
    if (propria) await repo.apagarMarca(propria.id)
    const chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela, contaId: t.contaId })
    const daCompra = chave ? await repo.marcaDaChave(chave) : null
    if (daCompra) await repo.apagarMarca(daCompra.id)
    return { ok: true }
  })
}

// ---- Gasto em dinheiro (lançamento manual) ----

type GastoEmDinheiro = { casaId: string; veiculoId: string; apelido: string; tipo: TipoGasto; valor: number; dia: string; descricao?: string; contaManualId: string | null; foraDaMedia?: boolean }

async function criarGastoEmDinheiro(repo: VeiculoGastosRepo, manual: ManualRepo, g: GastoEmDinheiro): Promise<{ transacaoId: string; gastoId: string }> {
  const contaId = await repo.contaDinheiro(g.casaId, g.contaManualId)
  const { valor, tipo } = valorGravado('BANK', 'gasto', g.valor)
  const transacaoId = await manual.criarLancamento(g.casaId, { contaId, descricao: g.descricao ?? descricaoDoLancamento(g.tipo, g.apelido), valor, tipo, dataISO: dataParaISO(g.dia) })
  try {
    await manual.salvarRegraTransacao(g.casaId, transacaoId, GRUPO_VEICULO, subDoLancamento(g.tipo))
    const gastoId = await repo.criarMarca({ casaId: g.casaId, veiculoId: g.veiculoId, tipo: g.tipo, foraDaMedia: g.foraDaMedia === true, transacaoId })
    return { transacaoId, gastoId }
  } catch (erro) {
    // Não deixa um gasto solto, sem categoria ou sem a marca, se algo não gravar.
    await manual.apagarRegraTransacao(transacaoId).catch(() => undefined)
    await manual.apagarLancamento(transacaoId).catch(() => undefined)
    throw erro
  }
}

// Desfaz o que criarGastoEmDinheiro fez (o lançamento manual e a marca). Usado quando o passo seguinte falha.
async function desfazerGastoEmDinheiro(repo: VeiculoGastosRepo, manual: ManualRepo, g: { transacaoId: string; gastoId: string }) {
  await repo.apagarMarca(g.gastoId).catch(() => undefined)
  await manual.apagarRegraTransacao(g.transacaoId).catch(() => undefined)
  await manual.apagarLancamento(g.transacaoId).catch(() => undefined)
}

export type EntradaGastoEmDinheiro = { veiculoId: unknown; tipo: unknown; valor: unknown; data: unknown; descricao?: unknown; foraDaMedia?: unknown; contaManualId?: unknown }

// "Lançar gasto" no veículo (dinheiro ou outro meio que não está no banco): cria um lançamento manual em Contas (categoria Carro e transporte)
// já marcado como do veículo. O dinheiro mora num lugar só.
export function lancarGastoVeiculo(repo: VeiculoGastosRepo, manual: ManualRepo, e: EntradaGastoEmDinheiro, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.veiculoId)) return { ok: false, erro: 'Escolha o veículo.' }
    if (!ehTipoGasto(e.tipo)) return { ok: false, erro: 'Escolha o tipo do gasto.' }
    const valor = validarValor(e.valor)
    if (!valor.ok) return valor
    const dia = validarDataLancamento(e.data, hoje)
    if (!dia.ok) return dia
    let descricao: string | undefined
    if (e.descricao !== undefined && e.descricao !== null && String(e.descricao).trim() !== '') {
      if (typeof e.descricao !== 'string' || e.descricao.replace(/\s+/g, ' ').trim().length < 2 || e.descricao.replace(/\s+/g, ' ').trim().length > 80) return { ok: false, erro: 'A descrição precisa ter de 2 a 80 letras.' }
      descricao = e.descricao.replace(/\s+/g, ' ').trim()
    }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const veiculo = await repo.veiculo(e.veiculoId)
    if (!veiculo) return { ok: false, erro: 'Veículo não encontrado.' }
    if (veiculo.arquivado) return { ok: false, erro: 'Esse veículo está arquivado. Desarquive-o para lançar gastos.' }
    await criarGastoEmDinheiro(repo, manual, { casaId, veiculoId: e.veiculoId, apelido: veiculo.apelido, tipo: e.tipo, valor: valor.valor, dia: dia.valor, descricao, contaManualId: idValido(e.contaManualId) ? e.contaManualId : null, foraDaMedia: e.foraDaMedia === true })
    return { ok: true }
  })
}

// ---- Abastecimento com valor ----

// Como o abastecimento foi pago: sem valor, em dinheiro/outro (cria o lançamento manual) ou numa compra que já está no banco/cartão.
export type PagamentoAbastecimento =
  | { forma: 'nenhum' }
  | { forma: 'dinheiro'; valor: unknown; contaManualId?: unknown }
  | { forma: 'banco'; transacaoId: unknown }

export type PagamentoGasto = PagamentoAbastecimento
export type ResultadoPagamento = { ok: true; gastoId: string | null; desfazer: () => Promise<void> } | { ok: false; erro: string }

// O dinheiro de um registro do veículo (serviço de manutenção, por exemplo): sem valor, em dinheiro (lançamento manual) ou numa compra
// do banco/cartão. Devolve o gasto criado (ou ligado) e como desfazê-lo se o passo seguinte falhar. Não grava o registro em si.
export async function resolverPagamento(repo: VeiculoGastosRepo, manual: ManualRepo, c: { casaId: string; veiculoId: string; apelido: string; tipo: TipoGasto; dia: string; pagamento?: PagamentoGasto }): Promise<ResultadoPagamento> {
  const pagamento = c.pagamento ?? { forma: 'nenhum' as const }
  if (pagamento.forma === 'nenhum') return { ok: true, gastoId: null, desfazer: async () => undefined }
  if (pagamento.forma === 'dinheiro') {
    const valor = validarValor(pagamento.valor)
    if (!valor.ok) return { ok: false, erro: `Valor pago: ${valor.erro.charAt(0).toLowerCase()}${valor.erro.slice(1)}` }
    const criado = await criarGastoEmDinheiro(repo, manual, { casaId: c.casaId, veiculoId: c.veiculoId, apelido: c.apelido, tipo: c.tipo, valor: valor.valor, dia: c.dia, contaManualId: idValido(pagamento.contaManualId) ? pagamento.contaManualId : null })
    return { ok: true, gastoId: criado.gastoId, desfazer: () => desfazerGastoEmDinheiro(repo, manual, criado) }
  }
  const marca = await marcarCompra(repo, { transacaoId: pagamento.transacaoId, veiculoId: c.veiculoId, tipo: c.tipo })
  if (!marca.ok) return marca
  return { ok: true, gastoId: marca.gastoId, desfazer: async () => undefined }
}

// Registra o abastecimento e, se houver, o valor. Valida tudo ANTES de gravar qualquer coisa; se o último passo falhar, desfaz o gasto criado.
export function registrarAbastecimentoPago(
  kmRepo: VeiculoKmRepo,
  repo: VeiculoGastosRepo,
  manual: ManualRepo,
  e: EntradaAbastecimento & { pagamento?: PagamentoAbastecimento },
  hoje: string = diaDeHoje(),
): Promise<RespostaAcao> {
  return tentar(async () => {
    const pagamento = e.pagamento ?? { forma: 'nenhum' as const }
    const p = await prepararAbastecimento(kmRepo, e, hoje)
    if (ehErroPreparo(p)) return p
    if (pagamento.forma === 'nenhum') {
      await kmRepo.criarAbastecimento(p.casaId, p.veiculoId, p.dados)
      return { ok: true }
    }
    const veiculo = await repo.veiculo(p.veiculoId)
    if (!veiculo) return { ok: false, erro: 'Veículo não encontrado.' }

    if (pagamento.forma === 'dinheiro') {
      const valor = validarValor(pagamento.valor)
      if (!valor.ok) return { ok: false, erro: `Valor pago: ${valor.erro.charAt(0).toLowerCase()}${valor.erro.slice(1)}` }
      const criado = await criarGastoEmDinheiro(repo, manual, { casaId: p.casaId, veiculoId: p.veiculoId, apelido: veiculo.apelido, tipo: 'combustivel', valor: valor.valor, dia: p.dados.data, contaManualId: idValido(pagamento.contaManualId) ? pagamento.contaManualId : null })
      try {
        await kmRepo.criarAbastecimento(p.casaId, p.veiculoId, { ...p.dados, gastoId: criado.gastoId })
      } catch (erro) {
        await desfazerGastoEmDinheiro(repo, manual, criado)
        throw erro
      }
      return { ok: true }
    }

    // Compra que já está no banco ou no cartão: vira gasto de combustível do veículo e o abastecimento fica ligado a ela.
    const marca = await marcarCompra(repo, { transacaoId: pagamento.transacaoId, veiculoId: p.veiculoId, tipo: 'combustivel' })
    if (!marca.ok) return marca
    if (await repo.abastecimentoLigado(marca.gastoId)) return { ok: false, erro: 'Essa compra já está ligada a outro abastecimento.' }
    await kmRepo.criarAbastecimento(p.casaId, p.veiculoId, { ...p.dados, gastoId: marca.gastoId })
    return { ok: true }
  })
}

// "Para completar": a compra de combustível já marcada ganha litros e km (e vira abastecimento, com o valor dela).
export function completarAbastecimento(kmRepo: VeiculoKmRepo, repo: VeiculoGastosRepo, e: EntradaAbastecimento & { gastoId: unknown }, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.gastoId)) return { ok: false, erro: 'Gasto não encontrado.' }
    const p = await prepararAbastecimento(kmRepo, e, hoje)
    if (ehErroPreparo(p)) return p
    const gasto = await repo.gasto(e.gastoId)
    if (!gasto || gasto.veiculoId !== p.veiculoId) return { ok: false, erro: 'Gasto não encontrado neste veículo.' }
    if (gasto.tipo !== 'combustivel') return { ok: false, erro: 'Só dá para completar gastos de combustível.' }
    if (await repo.abastecimentoLigado(gasto.id)) return { ok: false, erro: 'Esse gasto já tem abastecimento.' }
    await kmRepo.criarAbastecimento(p.casaId, p.veiculoId, { ...p.dados, gastoId: gasto.id })
    return { ok: true }
  })
}
