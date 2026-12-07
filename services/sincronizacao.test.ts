import { describe, expect, it, vi } from 'vitest'
import type { BancoRepo, Linha } from './banco-repo'
import { ErroPluggy, type ClientePluggy } from './pluggy/cliente'
import { sincronizar, sincronizarTodas } from './sincronizacao'

const config = { clientId: 'c', clientSecret: 's', itemId: 'item-1', itemIds: ['item-1'] }
const AGORA = Date.parse('2026-11-28T09:00:00Z')
const DIA = 86_400_000

function montar(opts: { casas?: Map<string, string>; casasInvestimentos?: Map<string, string>; consentExpiresAt?: string | null; leituraAnterior?: string | null; status?: string } = {}) {
  const gravado = { contas: [] as Linha[], transacoes: [] as Linha[], faturas: [] as Linha[], investimentos: [] as Linha[], historico: [] as Linha[] }
  const casas = opts.casas ?? new Map<string, string>()
  const repo: BancoRepo = {
    listarConexoes: vi.fn(async () => []),
    listarPausadas: vi.fn(async () => [] as string[]),
    removerSeNuncaCarregou: vi.fn(async () => 'removida' as const),
    obterCasaId: vi.fn(async () => 'casa-1'),
    salvarConexao: vi.fn(async () => ({ id: 'conx-1', leituraAnterior: opts.leituraAnterior ?? null })),
    marcarLeitura: vi.fn(async () => {}),
    salvarContas: vi.fn(async (l: Linha[]) => {
      gravado.contas.push(...l)
      return new Map(l.map((x) => [x.pluggy_id as string, `uuid-${x.pluggy_id}`]))
    }),
    casaDasContas: vi.fn(async () => casas),
    salvarTransacoes: vi.fn(async (l: Linha[]) => (gravado.transacoes.push(...l), l.length)),
    salvarFaturas: vi.fn(async (l: Linha[]) => (gravado.faturas.push(...l), l.length)),
    salvarInvestimentos: vi.fn(async (l: Linha[]) => {
      gravado.investimentos.push(...l)
      return new Map(l.map((x) => [x.pluggy_id as string, `uuid-${x.pluggy_id}`]))
    }),
    casaDosInvestimentos: vi.fn(async () => opts.casasInvestimentos ?? new Map<string, string>()),
    salvarHistoricoInvestimentos: vi.fn(async (l: Linha[]) => (gravado.historico.push(...l), l.length)),
  }
  const cliente = {
    buscarItem: vi.fn(async () => ({ id: 'item-1', status: opts.status ?? 'UPDATED', consentExpiresAt: opts.consentExpiresAt ?? new Date(AGORA + 200 * DIA).toISOString() })),
    listarContas: vi.fn(async () => [
      { id: 'b1', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'CC', number: '1234', balance: 10, currencyCode: 'BRL', itemId: 'item-1' },
      { id: 'k1', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Cartão', number: '9999', balance: 5, currencyCode: 'BRL', itemId: 'item-1' },
    ]),
    listarTransacoes: vi.fn(async (contaId: string) => [{ id: `t-${contaId}`, description: 'x', amount: 1, date: '2026-11-27T00:00:00Z', type: 'DEBIT', accountId: contaId }]),
    listarFaturas: vi.fn(async () => [{ id: 'f1', dueDate: '2026-12-10T00:00:00Z', totalAmount: 50, totalAmountCurrencyCode: 'BRL' }]),
    listarInvestimentos: vi.fn(async () => [{ id: 'inv1', name: 'CDB', type: 'FIXED_INCOME', balance: 100, itemId: 'item-1' }]),
  } as unknown as ClientePluggy
  return { repo, cliente, gravado }
}

describe('sincronizar', () => {
  it('grava contas, transações, faturas (só de cartão) e investimentos e marca a leitura', async () => {
    const { repo, cliente, gravado } = montar()
    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA })

    expect(r).toEqual({ ok: true, contas: 2, transacoes: 2, faturas: 1, investimentos: 1, diasParaVencer: 200 })
    expect(cliente.listarFaturas).toHaveBeenCalledTimes(1)
    expect(cliente.listarFaturas).toHaveBeenCalledWith('k1')
    expect(gravado.transacoes.map((t) => t.conta_id)).toEqual(['uuid-b1', 'uuid-k1'])
    expect(gravado.faturas[0]).toMatchObject({ conta_id: 'uuid-k1', casa_id: 'casa-1' })
    expect(repo.marcarLeitura).toHaveBeenCalledWith('conx-1', new Date(AGORA).toISOString())
  })

  it('grava movimentações e faturas no espaço da conta quando ela foi movida', async () => {
    const { repo, cliente, gravado } = montar({ casas: new Map([['uuid-k1', 'casa-pessoal']]) })
    await sincronizar({ cliente, repo, config, agora: () => AGORA })

    expect(gravado.transacoes.map((t) => t.casa_id)).toEqual(['casa-1', 'casa-pessoal'])
    expect(gravado.faturas[0]).toMatchObject({ conta_id: 'uuid-k1', casa_id: 'casa-pessoal' })
  })

  it('guarda um retrato do investimento por dia, no dia de São Paulo', async () => {
    const { repo, cliente, gravado } = montar()
    await sincronizar({ cliente, repo, config, agora: () => AGORA })

    expect(gravado.historico).toEqual([
      { casa_id: 'casa-1', investimento_id: 'uuid-inv1', dia: '2026-11-28', saldo: 100, valor_aplicado: null },
    ])
  })

  it('grava o retrato do investimento no espaço dele quando ele foi movido', async () => {
    const { repo, cliente, gravado } = montar({ casasInvestimentos: new Map([['uuid-inv1', 'casa-pessoal']]) })
    await sincronizar({ cliente, repo, config, agora: () => AGORA })

    expect(gravado.historico).toEqual([
      { casa_id: 'casa-pessoal', investimento_id: 'uuid-inv1', dia: '2026-11-28', saldo: 100, valor_aplicado: null },
    ])
  })

  it('primeira leitura pega 90 dias; as seguintes, 15', async () => {
    const a = montar()
    await sincronizar({ cliente: a.cliente, repo: a.repo, config, agora: () => AGORA })
    expect(a.cliente.listarTransacoes).toHaveBeenCalledWith('b1', { dateFrom: '2026-08-30' })

    const b = montar({ leituraAnterior: '2026-11-27T09:00:00Z' })
    await sincronizar({ cliente: b.cliente, repo: b.repo, config, agora: () => AGORA })
    expect(b.cliente.listarTransacoes).toHaveBeenCalledWith('b1', { dateFrom: '2026-11-13' })
  })

  it('conexão nova com o Pluggy ainda lendo: não lê, não grava e NÃO marca como lida (o cron de pendentes tenta de novo)', async () => {
    for (const status of ['UPDATING', 'LOGIN_IN_PROGRESS']) {
      const { repo, cliente } = montar({ status })
      const r = await sincronizar({ cliente, repo, config, agora: () => AGORA })
      expect(r).toEqual({ ok: false, motivo: 'aguardando_pluggy', status })
      expect(cliente.listarContas).not.toHaveBeenCalled()
      expect(repo.salvarContas).not.toHaveBeenCalled()
      expect(repo.marcarLeitura).not.toHaveBeenCalled()
    }
  })

  it('conexão que já foi lida segue sincronizando mesmo com o Pluggy atualizando (a leitura do dia não se perde)', async () => {
    const { repo, cliente } = montar({ status: 'UPDATING', leituraAnterior: '2026-11-27T09:00:00Z' })
    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA })
    expect(r.ok).toBe(true)
    expect(repo.marcarLeitura).toHaveBeenCalled()
  })

  it('autorização vencida: avisa, registra o status e não lê nem grava dados', async () => {
    const { repo, cliente } = montar({ consentExpiresAt: new Date(AGORA - DIA).toISOString() })
    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA })

    expect(r).toEqual({ ok: false, motivo: 'autorizacao_vencida', status: 'UPDATED' })
    expect(repo.salvarConexao).toHaveBeenCalled()
    expect(cliente.listarContas).not.toHaveBeenCalled()
    expect(repo.salvarContas).not.toHaveBeenCalled()
    expect(repo.marcarLeitura).not.toHaveBeenCalled()
  })

  it('erro do Pluggy no meio interrompe sem marcar a leitura', async () => {
    const { repo, cliente } = montar()
    ;(cliente.listarInvestimentos as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('falhou'))
    await expect(sincronizar({ cliente, repo, config, agora: () => AGORA })).rejects.toThrow('falhou')
    expect(repo.marcarLeitura).not.toHaveBeenCalled()
  })
  it('vários bancos: lê cada conexão, e uma que falha não derruba a outra', async () => {
    const ok = montar()
    const ruim = montar()
    ;(ruim.cliente.listarContas as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('falhou'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const usados: string[] = []
    const r = await sincronizarTodas({ ...config, itemIds: ['item-1', 'item-2'] }, (itemId) => {
      usados.push(itemId)
      return { ...(itemId === 'item-1' ? ok : ruim), agora: () => AGORA }
    })
    expect(usados).toEqual(['item-1', 'item-2'])
    expect(r.ok).toBe(false)
    expect(r.conexoes[0].resultado).toMatchObject({ ok: true, contas: 2 })
    expect(r.conexoes[1].resultado).toEqual({ ok: false, motivo: 'falha' })
    expect(ok.repo.marcarLeitura).toHaveBeenCalledTimes(1)
    expect(ruim.repo.marcarLeitura).not.toHaveBeenCalled()
  })
  it('vários bancos, todos bem: ok geral; o apelido vem do nome do banco quando o Pluggy informa', async () => {
    const a = montar()
    ;(a.cliente.buscarItem as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ id: 'item-1', status: 'UPDATED', connector: { name: 'Banco X' } })
    const b = montar()
    const r = await sincronizarTodas({ ...config, itemIds: ['item-1', 'item-2'] }, (itemId) => ({ ...(itemId === 'item-1' ? a : b), agora: () => AGORA }))
    expect(r.ok).toBe(true)
    expect(a.repo.salvarConexao).toHaveBeenCalledWith('casa-1', expect.objectContaining({ apelido: 'Banco X', pluggyItemId: 'item-1' }))
    expect(b.repo.salvarConexao).toHaveBeenCalledWith('casa-1', expect.objectContaining({ apelido: 'Meu Pluggy', pluggyItemId: 'item-2' }))
  })
})

describe('sincronizar com atualizarAntes', () => {
  const sem = async () => {}

  it('pede ao Pluggy que busque dados novos, espera ele terminar e só então lê', async () => {
    const { repo, cliente } = montar({ leituraAnterior: '2026-11-27T09:00:00Z' })
    const itens = ['UPDATED', 'UPDATING', 'UPDATING', 'UPDATED', 'UPDATED']
    cliente.buscarItem = vi.fn(async () => ({ id: 'item-1', status: itens.shift() ?? 'UPDATED' }))
    cliente.pedirAtualizacao = vi.fn(async () => ({ id: 'item-1', status: 'UPDATING' }))
    const esperar = vi.fn(sem)

    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA, atualizarAntes: true, esperar })

    expect(cliente.pedirAtualizacao).toHaveBeenCalledTimes(1)
    expect(esperar).toHaveBeenCalledTimes(3)
    expect(r.ok).toBe(true)
    expect(repo.marcarLeitura).toHaveBeenCalled()
  })

  it('se o Pluggy recusar o pedido, a leitura segue com o que ele já tem', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { repo, cliente } = montar({ leituraAnterior: '2026-11-27T09:00:00Z' })
    cliente.pedirAtualizacao = vi.fn(async () => { throw new ErroPluggy('segredo-que-nao-pode-vazar', 403) })

    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA, atualizarAntes: true, esperar: sem })

    expect(r.ok).toBe(true)
    expect(repo.marcarLeitura).toHaveBeenCalled()
    expect(erro).toHaveBeenCalledWith('O Pluggy não aceitou o pedido de atualização:', 'erro 403')
    erro.mockRestore()
  })

  it('não espera para sempre: depois de 8 pausas lê o que houver', async () => {
    const { repo, cliente } = montar({ leituraAnterior: '2026-11-27T09:00:00Z', status: 'UPDATING' })
    cliente.pedirAtualizacao = vi.fn(async () => ({ id: 'item-1', status: 'UPDATING' }))
    const esperar = vi.fn(sem)

    const r = await sincronizar({ cliente, repo, config, agora: () => AGORA, atualizarAntes: true, esperar })

    expect(cliente.pedirAtualizacao).not.toHaveBeenCalled() // já estava atualizando: só espera
    expect(esperar).toHaveBeenCalledTimes(8)
    expect(r.ok).toBe(true)
  })

  it('sem o pedido (padrão), nunca chama o PATCH nem espera', async () => {
    const { repo, cliente } = montar()
    cliente.pedirAtualizacao = vi.fn(async () => ({ id: 'item-1', status: 'UPDATING' }))
    const esperar = vi.fn(sem)
    await sincronizar({ cliente, repo, config, agora: () => AGORA, esperar })
    expect(cliente.pedirAtualizacao).not.toHaveBeenCalled()
    expect(esperar).not.toHaveBeenCalled()
  })
})
