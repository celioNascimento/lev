import { describe, expect, it, vi } from 'vitest'
import { desfazerInterna, marcarPessoaDaCasa, marcarSaque, type TransferenciasRepo } from './transferencias'

const TX = '11111111-1111-4111-8111-111111111111'
const DIN = '22222222-2222-4222-8222-222222222222'
const ENT = '33333333-3333-4333-8333-333333333333'
const MARCA = '44444444-4444-4444-8444-444444444444'

function repoFalso(sobre: Partial<TransferenciasRepo> = {}): TransferenciasRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    transacao: vi.fn().mockResolvedValue({ descricao: 'Saque 24h', valor: -200, dataISO: '2026-11-20T15:00:00Z', contaTipo: 'BANK', manual: false }),
    contaManual: vi.fn().mockResolvedValue(true),
    marca: vi.fn().mockResolvedValue(null),
    pessoas: vi.fn().mockResolvedValue([]),
    criarMarca: vi.fn().mockResolvedValue(MARCA),
    definirContrapartida: vi.fn().mockResolvedValue(undefined),
    criarEntradaNoDinheiro: vi.fn().mockResolvedValue(ENT),
    apagarMarca: vi.fn().mockResolvedValue(undefined),
    apagarLancamentoManual: vi.fn().mockResolvedValue(undefined),
    criarPessoa: vi.fn().mockResolvedValue(undefined),
    apagarPessoa: vi.fn().mockResolvedValue(undefined),
    ...sobre,
  }
}
const pix = { descricao: 'Transferência enviada pelo Pix|Giselle G', valor: -50, dataISO: '2026-11-14T15:00:00Z', contaTipo: 'BANK' as const, manual: false }

describe('marcarSaque', () => {
  it('marca a saída e cria a entrada no Dinheiro com o mesmo valor e data', async () => {
    const repo = repoFalso()
    expect(await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })).toEqual({ ok: true })
    expect(repo.criarMarca).toHaveBeenCalledWith('casa-1', TX)
    expect(repo.criarEntradaNoDinheiro).toHaveBeenCalledWith('casa-1', DIN, 200, '2026-11-20T15:00:00Z')
    expect(repo.definirContrapartida).toHaveBeenCalledWith(MARCA, ENT)
  })
  it('repetir não cria outra entrada quando já está completo', async () => {
    const repo = repoFalso({ marca: vi.fn().mockResolvedValue({ id: MARCA, contrapartidaId: ENT }) })
    expect(await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })).toEqual({ ok: true })
    expect(repo.criarEntradaNoDinheiro).not.toHaveBeenCalled()
  })
  it('se a marca existe sem entrada (falha anterior), cria só a entrada', async () => {
    const repo = repoFalso({ marca: vi.fn().mockResolvedValue({ id: MARCA, contrapartidaId: null }) })
    await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })
    expect(repo.criarMarca).not.toHaveBeenCalled()
    expect(repo.criarEntradaNoDinheiro).toHaveBeenCalledTimes(1)
    expect(repo.definirContrapartida).toHaveBeenCalledWith(MARCA, ENT)
  })
  it('recusa entrada, cartão, lançamento manual, destino que não é manual e ids ruins', async () => {
    for (const t of [{ valor: 100 }, { contaTipo: 'CREDIT' as const }, { manual: true }]) {
      const repo = repoFalso({ transacao: vi.fn().mockResolvedValue({ ...pix, ...t }) })
      expect(await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })).toMatchObject({ ok: false })
      expect(repo.criarMarca).not.toHaveBeenCalled()
    }
    const semDestino = repoFalso({ contaManual: vi.fn().mockResolvedValue(false) })
    expect(await marcarSaque(semDestino, { transacaoId: TX, contaDestinoId: DIN })).toMatchObject({ ok: false })
    expect(semDestino.criarMarca).not.toHaveBeenCalled()
    expect(await marcarSaque(repoFalso(), { transacaoId: 'x', contaDestinoId: DIN })).toMatchObject({ ok: false })
    expect(await marcarSaque(repoFalso(), { transacaoId: TX, contaDestinoId: null })).toMatchObject({ ok: false })
  })
  it('sem acesso à casa não grava', async () => {
    const repo = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })).toMatchObject({ ok: false })
    expect(repo.criarMarca).not.toHaveBeenCalled()
  })
})

describe('marcarPessoaDaCasa', () => {
  it('guarda o nome normalizado da pessoa', async () => {
    const repo = repoFalso({ transacao: vi.fn().mockResolvedValue(pix) })
    expect(await marcarPessoaDaCasa(repo, { transacaoId: TX })).toEqual({ ok: true })
    expect(repo.criarPessoa).toHaveBeenCalledWith('casa-1', 'giselle g')
  })
  it('já marcada não duplica', async () => {
    const repo = repoFalso({ transacao: vi.fn().mockResolvedValue(pix), pessoas: vi.fn().mockResolvedValue([{ id: 'p1', trecho: 'giselle g' }]) })
    expect(await marcarPessoaDaCasa(repo, { transacaoId: TX })).toEqual({ ok: true })
    expect(repo.criarPessoa).not.toHaveBeenCalled()
  })
  it('sem nome na descrição ou fora do banco é recusada', async () => {
    const semNome = repoFalso({ transacao: vi.fn().mockResolvedValue({ ...pix, descricao: 'Pagamento de fatura' }) })
    expect(await marcarPessoaDaCasa(semNome, { transacaoId: TX })).toMatchObject({ ok: false, erro: expect.stringMatching(/nome da pessoa/) })
    const cartao = repoFalso({ transacao: vi.fn().mockResolvedValue({ ...pix, contaTipo: 'CREDIT' }) })
    expect(await marcarPessoaDaCasa(cartao, { transacaoId: TX })).toMatchObject({ ok: false })
    expect(semNome.criarPessoa).not.toHaveBeenCalled()
  })
})

describe('desfazerInterna', () => {
  it('desfaz o saque: apaga a entrada manual e a marca', async () => {
    const repo = repoFalso({ marca: vi.fn().mockResolvedValue({ id: MARCA, contrapartidaId: ENT }) })
    expect(await desfazerInterna(repo, { transacaoId: TX })).toEqual({ ok: true })
    expect(repo.apagarLancamentoManual).toHaveBeenCalledWith(ENT)
    expect(repo.apagarMarca).toHaveBeenCalledWith(MARCA)
  })
  it('desfaz a pessoa da casa', async () => {
    const repo = repoFalso({ transacao: vi.fn().mockResolvedValue(pix), pessoas: vi.fn().mockResolvedValue([{ id: 'p1', trecho: 'giselle g' }, { id: 'p2', trecho: 'outra pessoa' }]) })
    expect(await desfazerInterna(repo, { transacaoId: TX })).toEqual({ ok: true })
    expect(repo.apagarPessoa).toHaveBeenCalledTimes(1)
    expect(repo.apagarPessoa).toHaveBeenCalledWith('p1')
  })
  it('sem marca nem pessoa avisa que não há o que desfazer', async () => {
    expect(await desfazerInterna(repoFalso({ transacao: vi.fn().mockResolvedValue(pix) }), { transacaoId: TX })).toMatchObject({ ok: false, erro: expect.stringMatching(/nada para desfazer/) })
  })
  it('erro do banco vira mensagem amigável', async () => {
    const repo = repoFalso({ criarMarca: vi.fn().mockRejectedValue(new Error('detalhe interno')) })
    expect(await marcarSaque(repo, { transacaoId: TX, contaDestinoId: DIN })).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})
