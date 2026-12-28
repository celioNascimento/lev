import { describe, expect, it, vi } from 'vitest'
import { confirmarPagamentoExtrato, definirValorDoMes, voltarAoEstimado, vincularAoExtrato, criarContaAPagar, criarContaDaSaida, desmarcarContaPaga, recusarSugestao, resolverDuplicidade, editarContaAPagar, encerrarContaAPagar, excluirContaAPagar, marcarContaPaga, type ContaDoBanco, type ContasAPagarRepo } from './contas-a-pagar'
import type { ManualRepo } from './manual'
import type { PagamentoConta } from '@/lib/financas/contas-a-pagar'

const ID = '11111111-1111-4111-8111-111111111111'
const LANC = '22222222-2222-4222-8222-222222222222'
const MANUAL = '33333333-3333-4333-8333-333333333333'
const NOVA = '44444444-4444-4444-8444-444444444444'
const SAIDA = '55555555-5555-4555-8555-555555555555'

const luz: ContaDoBanco = { id: ID, casaId: 'casa-1', nome: 'Luz', grupo: 'Moradia', sub: 'Energia', recorrencia: 'mensal', dia: 10, mes: null, dataAvulsa: null, valorEstimado: 120, inicio: '2026-10', fim: null, noCartao: false, transacaoOrigemId: null }

function repoFalso(sobre: Partial<ContasAPagarRepo> = {}): ContasAPagarRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn().mockResolvedValue(luz),
    criar: vi.fn().mockResolvedValue(NOVA),
    editar: vi.fn().mockResolvedValue(undefined),
    encerrar: vi.fn().mockResolvedValue(undefined),
    excluir: vi.fn().mockResolvedValue(undefined),
    pagamento: vi.fn().mockResolvedValue(null),
    salvarPagamento: vi.fn().mockResolvedValue(undefined),
    apagarPagamento: vi.fn().mockResolvedValue(undefined),
    contaDinheiro: vi.fn().mockResolvedValue(MANUAL),
    saidaDoExtrato: vi.fn().mockResolvedValue({ valor: 118.4, dia: '2026-12-09' }),
    transacaoJaLigada: vi.fn().mockResolvedValue(false),
    lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'corrente', valor: 118.4, dia: '2026-12-03', casaId: 'casa-1' }),
    origemJaUsada: vi.fn().mockResolvedValue(false),
    trocarPorExtrato: vi.fn().mockResolvedValue(undefined),
    recusar: vi.fn().mockResolvedValue(undefined),
    valorDoMes: vi.fn().mockResolvedValue(null),
    salvarValorDoMes: vi.fn().mockResolvedValue(undefined),
    apagarValorDoMes: vi.fn().mockResolvedValue(undefined),
    ...sobre,
  }
}

function manualFalso(sobre: Partial<ManualRepo> = {}): ManualRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn(), criarConta: vi.fn(), contarLancamentos: vi.fn(), apagarConta: vi.fn(),
    lancamentoManual: vi.fn().mockResolvedValue({ contaTipo: 'BANK' }),
    criarLancamento: vi.fn().mockResolvedValue(LANC),
    atualizarLancamento: vi.fn(),
    apagarLancamento: vi.fn().mockResolvedValue(undefined),
    salvarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    apagarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    salvarNota: vi.fn(), removerNota: vi.fn(),
    ...sobre,
  } as ManualRepo
}

const HOJE = '2026-12-04'

describe('criarContaAPagar', () => {
  it('valida e grava na casa de quem está logado', async () => {
    const repo = repoFalso()
    const r = await criarContaAPagar(repo, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: '120' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(repo.criar).toHaveBeenCalledWith('casa-1', expect.objectContaining({ nome: 'Luz', dia: 10, inicio: '2026-12', valorEstimado: 120 }))
  })
  it('não grava com dado ruim nem sem acesso', async () => {
    const repo = repoFalso()
    expect(await criarContaAPagar(repo, { nome: 'Luz', grupo: '', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)).toMatchObject({ ok: false })
    const sem = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await criarContaAPagar(sem, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)).toMatchObject({ ok: false })
    expect(repo.criar).not.toHaveBeenCalled()
    expect(sem.criar).not.toHaveBeenCalled()
  })
  it('transforma falha do banco em mensagem amigável', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ criar: vi.fn().mockRejectedValue(new Error('boom')) })
    const r = await criarContaAPagar(repo, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    erro.mockRestore()
  })
})

describe('marcarContaPaga', () => {
  it('pelo banco só marca: não cria gasto', async () => {
    const repo = repoFalso()
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', valorReal: '118,40', forma: 'banco' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(manual.criarLancamento).not.toHaveBeenCalled()
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', { contaId: ID, competencia: '2026-12', valorReal: 118.4, pagoEm: HOJE, forma: 'banco', transacaoId: null })
  })
  it('valor em branco vale o estimado', async () => {
    const repo = repoFalso()
    await marcarContaPaga(repo, manualFalso(), { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ valorReal: 120 }))
  })
  it('em dinheiro cria o gasto manual categorizado e liga ao pagamento', async () => {
    const repo = repoFalso()
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', valorReal: 100, forma: 'dinheiro', pagoEm: '2026-12-03' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(repo.contaDinheiro).toHaveBeenCalledWith('casa-1', null)
    expect(manual.criarLancamento).toHaveBeenCalledWith('casa-1', { contaId: MANUAL, descricao: 'Luz', valor: -100, tipo: 'DEBIT', dataISO: '2026-12-03T12:00:00-03:00' })
    expect(manual.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', LANC, 'Moradia', 'Energia')
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ forma: 'dinheiro', transacaoId: LANC, pagoEm: '2026-12-03' }))
  })
  it('se gravar o pagamento falha, o gasto criado é desfeito', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ salvarPagamento: vi.fn().mockRejectedValue(new Error('boom')) })
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'dinheiro' }, HOJE)
    expect(r).toMatchObject({ ok: false })
    expect(manual.apagarLancamento).toHaveBeenCalledWith(LANC)
    erro.mockRestore()
  })
  it('recusa conta de outra casa, mês em que não vence, repetida, data futura e forma inválida', async () => {
    const manual = manualFalso()
    const outra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) })
    expect(await marcarContaPaga(outra, manual, { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    const repo = repoFalso()
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-09', forma: 'banco' }, HOJE)).toEqual({ ok: false, erro: 'Essa conta não vence nesse mês.' })
    const jaPaga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 1, pagoEm: HOJE, forma: 'banco', transacaoId: null }
    const repetida = repoFalso({ pagamento: vi.fn().mockResolvedValue(jaPaga) })
    expect(await marcarContaPaga(repetida, manual, { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'banco', pagoEm: '2026-12-30' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'pix' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: 'x', competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    expect(repo.salvarPagamento).not.toHaveBeenCalled()
    expect(manual.criarLancamento).not.toHaveBeenCalled()
  })
})

describe('desmarcarContaPaga', () => {
  it('apaga a marca e o gasto manual que o Levia criou', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 100, pagoEm: HOJE, forma: 'dinheiro', transacaoId: LANC }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    const manual = manualFalso()
    expect(await desmarcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12' })).toEqual({ ok: true })
    expect(repo.apagarPagamento).toHaveBeenCalledWith(ID, '2026-12')
    expect(manual.apagarLancamento).toHaveBeenCalledWith(LANC)
  })
  it('pagamento pelo banco só tira a marca', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 100, pagoEm: HOJE, forma: 'banco', transacaoId: null }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    const manual = manualFalso()
    await desmarcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12' })
    expect(repo.apagarPagamento).toHaveBeenCalled()
    expect(manual.apagarLancamento).not.toHaveBeenCalled()
  })
  it('gasto manual que a pessoa já tinha e ligou à conta (forma banco) não é apagado', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 100, pagoEm: HOJE, forma: 'banco', transacaoId: LANC }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    const manual = manualFalso()
    await desmarcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12' })
    expect(repo.apagarPagamento).toHaveBeenCalled()
    expect(manual.apagarLancamento).not.toHaveBeenCalled()
    expect(manual.apagarRegraTransacao).not.toHaveBeenCalled()
  })
  it('sem marca, não faz nada e responde ok', async () => {
    const repo = repoFalso()
    expect(await desmarcarContaPaga(repo, manualFalso(), { contaId: ID, competencia: '2026-12' })).toEqual({ ok: true })
    expect(repo.apagarPagamento).not.toHaveBeenCalled()
  })
})

describe('editar, encerrar e excluir', () => {
  it('edita nome, categoria e valor estimado', async () => {
    const repo = repoFalso()
    expect(await editarContaAPagar(repo, { id: ID, nome: 'Energia', grupo: 'Moradia', valorEstimado: '130' })).toEqual({ ok: true })
    expect(repo.editar).toHaveBeenCalledWith(ID, { nome: 'Energia', grupo: 'Moradia', sub: null, valorEstimado: 130 })
  })
  it('encerra a partir de um mês (último mês = anterior)', async () => {
    const repo = repoFalso()
    expect(await encerrarContaAPagar(repo, { id: ID, mes: '2027-02' })).toEqual({ ok: true })
    expect(repo.encerrar).toHaveBeenCalledWith(ID, '2027-01')
  })
  it('recusa encerrar avulsa ou no primeiro mês', async () => {
    const avulsa = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, recorrencia: 'avulsa', dia: null, dataAvulsa: '2026-12-05' }) })
    expect(await encerrarContaAPagar(avulsa, { id: ID, mes: '2027-02' })).toMatchObject({ ok: false })
    const repo = repoFalso()
    expect(await encerrarContaAPagar(repo, { id: ID, mes: '2026-10' })).toMatchObject({ ok: false })
    expect(repo.encerrar).not.toHaveBeenCalled()
  })
  it('exclui só conta da própria casa', async () => {
    const repo = repoFalso()
    expect(await excluirContaAPagar(repo, ID)).toEqual({ ok: true })
    const outra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) })
    expect(await excluirContaAPagar(outra, ID)).toMatchObject({ ok: false })
    expect(outra.excluir).not.toHaveBeenCalled()
  })
})

const EXTRATO = '44444444-4444-4444-8444-444444444444'

describe('confirmarPagamentoExtrato', () => {
  it('liga a conta à saída do extrato, com o valor e o dia dela', async () => {
    const repo = repoFalso()
    expect(await confirmarPagamentoExtrato(repo, { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO })).toEqual({ ok: true })
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', { contaId: ID, competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-09', forma: 'banco', transacaoId: EXTRATO })
  })
  it('recusa saída inexistente, já ligada, conta já paga, de outra casa e mês errado', async () => {
    const e = { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO }
    const sem = repoFalso({ saidaDoExtrato: vi.fn().mockResolvedValue(null) })
    expect(await confirmarPagamentoExtrato(sem, e)).toMatchObject({ ok: false })
    const ligada = repoFalso({ transacaoJaLigada: vi.fn().mockResolvedValue(true) })
    expect(await confirmarPagamentoExtrato(ligada, e)).toMatchObject({ ok: false })
    const paga = repoFalso({ pagamento: vi.fn().mockResolvedValue({ contaId: ID, competencia: '2026-12', valorReal: 1, pagoEm: HOJE, forma: 'banco', transacaoId: null }) })
    expect(await confirmarPagamentoExtrato(paga, e)).toMatchObject({ ok: false })
    const outra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) })
    expect(await confirmarPagamentoExtrato(outra, e)).toMatchObject({ ok: false })
    expect(await confirmarPagamentoExtrato(repoFalso(), { ...e, competencia: '2026-09' })).toMatchObject({ ok: false })
    for (const r of [sem, ligada, paga, outra]) expect(r.salvarPagamento).not.toHaveBeenCalled()
  })
})

describe('recusarSugestao', () => {
  it('guarda a recusa na casa de quem está logado', async () => {
    const repo = repoFalso()
    expect(await recusarSugestao(repo, { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO })).toEqual({ ok: true })
    expect(repo.recusar).toHaveBeenCalledWith('casa-1', ID, '2026-12', EXTRATO)
  })
})

describe('resolverDuplicidade', () => {
  const dinheiro: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-09', forma: 'dinheiro', transacaoId: LANC }
  it('"é o mesmo": troca pelo extrato e apaga o gasto manual', async () => {
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(dinheiro) })
    const manual = manualFalso()
    expect(await resolverDuplicidade(repo, manual, { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO, mesmo: true })).toEqual({ ok: true })
    expect(repo.trocarPorExtrato).toHaveBeenCalledWith(ID, '2026-12', { valorReal: 118.4, pagoEm: '2026-12-09', transacaoId: EXTRATO })
    expect(manual.apagarLancamento).toHaveBeenCalledWith(LANC)
  })
  it('se não conseguir apagar o gasto manual, o pagamento já fica no extrato e responde ok', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(dinheiro) })
    const manual = manualFalso({ apagarLancamento: vi.fn().mockRejectedValue(new Error('boom')) })
    expect(await resolverDuplicidade(repo, manual, { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO, mesmo: true })).toEqual({ ok: true })
    expect(repo.trocarPorExtrato).toHaveBeenCalled()
    erro.mockRestore()
  })
  it('"são dois": só guarda a recusa, sem mexer em nada', async () => {
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(dinheiro) })
    const manual = manualFalso()
    expect(await resolverDuplicidade(repo, manual, { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO, mesmo: false })).toEqual({ ok: true })
    expect(repo.recusar).toHaveBeenCalledWith('casa-1', ID, '2026-12', EXTRATO)
    expect(repo.trocarPorExtrato).not.toHaveBeenCalled()
    expect(manual.apagarLancamento).not.toHaveBeenCalled()
  })
  it('só vale para pagamento em dinheiro e para saída ainda livre', async () => {
    const manual = manualFalso()
    const e = { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO, mesmo: true }
    expect(await resolverDuplicidade(repoFalso(), manual, e)).toMatchObject({ ok: false })
    const banco = repoFalso({ pagamento: vi.fn().mockResolvedValue({ ...dinheiro, forma: 'banco', transacaoId: null }) })
    expect(await resolverDuplicidade(banco, manual, e)).toMatchObject({ ok: false })
    const ligada = repoFalso({ pagamento: vi.fn().mockResolvedValue(dinheiro), transacaoJaLigada: vi.fn().mockResolvedValue(true) })
    expect(await resolverDuplicidade(ligada, manual, e)).toMatchObject({ ok: false })
    expect(await resolverDuplicidade(repoFalso(), manual, { ...e, mesmo: 'talvez' })).toMatchObject({ ok: false })
    expect(manual.apagarLancamento).not.toHaveBeenCalled()
  })
})

describe('vincularAoExtrato', () => {
  const entrada = { contaId: ID, competencia: '2026-12', transacaoId: EXTRATO }
  const bancoSemLigacao: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 120, pagoEm: '2026-12-10', forma: 'banco', transacaoId: null }

  it('conta aberta: marca como paga pelo banco com o valor e o dia da saída', async () => {
    const repo = repoFalso()
    expect(await vincularAoExtrato(repo, entrada)).toEqual({ ok: true })
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', { contaId: ID, competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-09', forma: 'banco', transacaoId: EXTRATO })
    expect(repo.trocarPorExtrato).not.toHaveBeenCalled()
  })

  it('conta já paga pelo banco sem ligação: liga e passa a valer o valor e o dia da saída', async () => {
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(bancoSemLigacao) })
    expect(await vincularAoExtrato(repo, entrada)).toEqual({ ok: true })
    expect(repo.trocarPorExtrato).toHaveBeenCalledWith(ID, '2026-12', { valorReal: 118.4, pagoEm: '2026-12-09', transacaoId: EXTRATO })
    expect(repo.salvarPagamento).not.toHaveBeenCalled()
  })

  it('conta paga em dinheiro: não vincula à mão e explica', async () => {
    const dinheiro: PagamentoConta = { ...bancoSemLigacao, forma: 'dinheiro', transacaoId: LANC }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(dinheiro) })
    const r = await vincularAoExtrato(repo, entrada)
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).toContain('dinheiro')
    expect(repo.trocarPorExtrato).not.toHaveBeenCalled()
  })

  it('conta já ligada ao extrato não é trocada por outra', async () => {
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue({ ...bancoSemLigacao, transacaoId: LANC }) })
    expect((await vincularAoExtrato(repo, entrada)).ok).toBe(false)
    expect(repo.trocarPorExtrato).not.toHaveBeenCalled()
  })

  it('recusa saída que já pertence a outro pagamento, que não existe ou id inválido', async () => {
    expect((await vincularAoExtrato(repoFalso({ transacaoJaLigada: vi.fn().mockResolvedValue(true) }), entrada)).ok).toBe(false)
    const sem = repoFalso({ saidaDoExtrato: vi.fn().mockResolvedValue(null) })
    expect((await vincularAoExtrato(sem, entrada)).ok).toBe(false)
    expect(sem.salvarPagamento).not.toHaveBeenCalled()
    expect((await vincularAoExtrato(repoFalso(), { ...entrada, transacaoId: 'lixo' })).ok).toBe(false)
    expect((await vincularAoExtrato(repoFalso(), { ...entrada, competencia: 'x' })).ok).toBe(false)
  })

  it('recusa conta de outra casa ou mês em que ela não vence', async () => {
    expect((await vincularAoExtrato(repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) }), entrada)).ok).toBe(false)
    expect((await vincularAoExtrato(repoFalso(), { ...entrada, competencia: '2026-09' })).ok).toBe(false)
  })
})

describe('criarContaDaSaida', () => {
  const pedido = { transacaoId: SAIDA, nome: 'Luz', grupo: 'Moradia', sub: 'Energia', recorrencia: 'mensal', dia: 3, valorEstimado: '120' }

  it('saída do mês atual: cria a conta e já a marca como paga, ligada ao lançamento', async () => {
    const repo = repoFalso()
    expect(await criarContaDaSaida(repo, pedido, HOJE)).toEqual({ ok: true })
    expect(repo.criar).toHaveBeenCalledWith('casa-1', expect.objectContaining({ nome: 'Luz', noCartao: false, transacaoOrigemId: null, inicio: '2026-12', valorEstimado: 120 }))
    // O valor real e o dia são os do lançamento (do banco), não os digitados.
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', { contaId: NOVA, competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-03', forma: 'banco', transacaoId: SAIDA })
  })
  it('gasto manual: liga ao gasto que já existe, sem criar outro', async () => {
    const repo = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'manual', valor: 40, dia: '2026-12-02', casaId: 'casa-1' }) })
    const manual = manualFalso()
    expect(await criarContaDaSaida(repo, pedido, HOJE)).toEqual({ ok: true })
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ forma: 'banco', transacaoId: SAIDA, valorReal: 40 }))
    expect(manual.criarLancamento).not.toHaveBeenCalled()
  })
  it('saída de mês anterior: só modelo, sem pagamento, e guarda a origem', async () => {
    const repo = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'corrente', valor: 118.4, dia: '2026-11-28', casaId: 'casa-1' }) })
    expect(await criarContaDaSaida(repo, pedido, HOJE)).toEqual({ ok: true })
    expect(repo.criar).toHaveBeenCalledWith('casa-1', expect.objectContaining({ noCartao: false, transacaoOrigemId: SAIDA, inicio: '2026-12' }))
    expect(repo.salvarPagamento).not.toHaveBeenCalled()
  })
  it('compra do cartão: nasce "No cartão", sem pagamento, e guarda a origem', async () => {
    const repo = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'cartao', valor: 45, dia: '2026-12-03', casaId: 'casa-1' }) })
    expect(await criarContaDaSaida(repo, pedido, HOJE)).toEqual({ ok: true })
    expect(repo.criar).toHaveBeenCalledWith('casa-1', expect.objectContaining({ noCartao: true, transacaoOrigemId: SAIDA }))
    expect(repo.salvarPagamento).not.toHaveBeenCalled()
  })
  it('"uma vez" só vale quando a saída vira o pagamento do mês', async () => {
    const avulsa = { ...pedido, recorrencia: 'avulsa', dia: undefined, data: '2026-12-03' }
    const cartao = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'cartao', valor: 45, dia: '2026-12-03', casaId: 'casa-1' }) })
    expect(await criarContaDaSaida(cartao, avulsa, HOJE)).toMatchObject({ ok: false })
    expect(cartao.criar).not.toHaveBeenCalled()
    const corrente = repoFalso()
    expect(await criarContaDaSaida(corrente, avulsa, HOJE)).toEqual({ ok: true })
    expect(corrente.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ competencia: '2026-12' }))
  })
  it('para nascer paga, o vencimento tem de cair no mês do lançamento', async () => {
    const repo = repoFalso()
    const anualEmOutroMes = { ...pedido, recorrencia: 'anual', mes: 5 }
    expect(await criarContaDaSaida(repo, anualEmOutroMes, HOJE)).toMatchObject({ ok: false })
    expect(repo.criar).not.toHaveBeenCalled()
    expect(await criarContaDaSaida(repo, { ...pedido, recorrencia: 'anual', mes: 12 }, HOJE)).toEqual({ ok: true })
  })
  it('recusa lançamento que já virou conta ou já está ligado a um pagamento', async () => {
    const ligado = repoFalso({ transacaoJaLigada: vi.fn().mockResolvedValue(true) })
    expect(await criarContaDaSaida(ligado, pedido, HOJE)).toMatchObject({ ok: false })
    const origem = repoFalso({ origemJaUsada: vi.fn().mockResolvedValue(true) })
    expect(await criarContaDaSaida(origem, pedido, HOJE)).toMatchObject({ ok: false })
    expect(ligado.criar).not.toHaveBeenCalled()
    expect(origem.criar).not.toHaveBeenCalled()
  })
  it('recusa lançamento de outro espaço, inexistente, entrada ou id inválido', async () => {
    const outro = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue({ id: SAIDA, tipo: 'corrente', valor: 10, dia: '2026-12-03', casaId: 'casa-2' }) })
    expect(await criarContaDaSaida(outro, pedido, HOJE)).toMatchObject({ ok: false, erro: expect.stringMatching(/outro espaço/) })
    const nenhum = repoFalso({ lancamentoDaSaida: vi.fn().mockResolvedValue(null) })
    expect(await criarContaDaSaida(nenhum, pedido, HOJE)).toMatchObject({ ok: false })
    expect(await criarContaDaSaida(repoFalso(), { ...pedido, transacaoId: 'x' }, HOJE)).toMatchObject({ ok: false })
    expect(outro.criar).not.toHaveBeenCalled()
    expect(nenhum.criar).not.toHaveBeenCalled()
  })
  it('sem acesso ou com dado ruim, não grava', async () => {
    const sem = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await criarContaDaSaida(sem, pedido, HOJE)).toMatchObject({ ok: false })
    const repo = repoFalso()
    expect(await criarContaDaSaida(repo, { ...pedido, grupo: '' }, HOJE)).toMatchObject({ ok: false })
    expect(sem.criar).not.toHaveBeenCalled()
    expect(repo.criar).not.toHaveBeenCalled()
  })
  it('se o pagamento falhar, desfaz a conta (nada fica pela metade)', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ salvarPagamento: vi.fn().mockRejectedValue(new Error('boom')) })
    expect(await criarContaDaSaida(repo, pedido, HOJE)).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    expect(repo.excluir).toHaveBeenCalledWith(NOVA)
    erro.mockRestore()
  })
})

describe('valor deste mês', () => {
  const HOJE = '2026-12-28'

  it('grava o valor de um mês ainda não pago, na casa de quem está logado', async () => {
    const repo = repoFalso()
    expect(await definirValorDoMes(repo, { contaId: ID, competencia: '2027-01', valor: '236,55' }, HOJE)).toEqual({ ok: true })
    expect(repo.salvarValorDoMes).toHaveBeenCalledWith('casa-1', ID, '2027-01', 236.55)
    expect(repo.apagarValorDoMes).not.toHaveBeenCalled()
  })

  it('valor igual ao estimado apaga o ajuste em vez de gravar', async () => {
    const repo = repoFalso()
    expect(await definirValorDoMes(repo, { contaId: ID, competencia: '2027-01', valor: 120 }, HOJE)).toEqual({ ok: true })
    expect(repo.apagarValorDoMes).toHaveBeenCalledWith(ID, '2027-01')
    expect(repo.salvarValorDoMes).not.toHaveBeenCalled()
  })

  it('recusa mês já pago e conta de outra casa, sem gravar', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2027-01', valorReal: 230, pagoEm: '2027-01-05', forma: 'banco', transacaoId: null }
    const repoPaga = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    expect(await definirValorDoMes(repoPaga, { contaId: ID, competencia: '2027-01', valor: 236.55 }, HOJE)).toEqual({ ok: false, erro: 'Esta conta já está paga neste mês. O valor que vale é o do pagamento.' })
    const repoOutra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'casa-2' }) })
    expect(await definirValorDoMes(repoOutra, { contaId: ID, competencia: '2027-01', valor: 236.55 }, HOJE)).toEqual({ ok: false, erro: 'Conta não encontrada.' })
    expect(repoPaga.salvarValorDoMes).not.toHaveBeenCalled()
    expect(repoOutra.salvarValorDoMes).not.toHaveBeenCalled()
  })

  it('falha do banco vira mensagem amigável', async () => {
    const repo = repoFalso({ salvarValorDoMes: vi.fn().mockRejectedValue(new Error('boom')) })
    const r = await definirValorDoMes(repo, { contaId: ID, competencia: '2027-01', valor: 236.55 }, HOJE)
    expect(r.ok).toBe(false)
  })

  it('voltar ao estimado apaga o ajuste do mês', async () => {
    const repo = repoFalso()
    expect(await voltarAoEstimado(repo, { contaId: ID, competencia: '2027-01' })).toEqual({ ok: true })
    expect(repo.apagarValorDoMes).toHaveBeenCalledWith(ID, '2027-01')
    expect(await voltarAoEstimado(repo, { contaId: ID, competencia: 'jan' })).toEqual({ ok: false, erro: 'Mês inválido.' })
  })

  it('pagar com o valor em branco usa o valor do mês, se houver', async () => {
    const repo = repoFalso({ valorDoMes: vi.fn().mockResolvedValue(236.55) })
    expect(await marcarContaPaga(repo, manualFalso(), { contaId: ID, competencia: '2026-12', forma: 'banco', valorReal: '' }, '2026-12-20')).toEqual({ ok: true })
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ valorReal: 236.55 }))
  })
})
