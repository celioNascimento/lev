import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelExtrato } from './PainelExtrato'
import { montarExtrato } from '@/lib/financas/extrato'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ criarContaDaSaidaAcao: vi.fn(), vincularAoExtratoAcao: vi.fn(), dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn(), marcarSaqueAcao: vi.fn(), marcarPessoaDaCasaAcao: vi.fn(), desfazerInternaAcao: vi.fn(), escolherMesGastoAcao: vi.fn(), desfazerMesGastoAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: 'x', descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const dados = [
  tx({ id: 'a', descricao: 'MERCADO CENTRAL', valor: -100, data: '2026-11-03T15:00:00Z' }),
  tx({ id: 'b', descricao: 'SALARIO', valor: 1000, tipo: 'CREDIT', categoria: 'Salary', data: '2026-11-03T16:00:00Z' }),
  tx({ id: 'n', descricao: 'PIX CELULAR', valor: -900, nota: 'celular da Giselle', data: '2026-11-04T15:00:00Z' }),
  tx({ id: 'c', descricao: 'PGTO FATURA', valor: -300, categoria: 'Credit card payment', data: '2026-11-07T15:00:00Z' }),
]
const conta = { id: 'c1', nome: 'Conta Nubank', finalNumero: '1234', saldo: 600, atualizadaEm: '2026-11-10T10:00:00Z' }

describe('PainelExtrato', () => {
  it('mostra saldo, entradas e saídas, dias com saldo final e a categoria dos gastos para editar', () => {
    render(<PainelExtrato conta={conta} extrato={montarExtrato(dados, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado', 'Outros']} />)
    expect(screen.getByText(/Conta Nubank · final 1234/)).toBeTruthy()
    expect(screen.getAllByText(/600,00/).length).toBeGreaterThan(0)
    expect(screen.getByText('Entrou no mês')).toBeTruthy()
    // Entrou · Saldo (centro, em destaque) · Saiu
    expect(screen.getByRole('heading', { level: 1, name: /Conta Nubank · final 1234/ })).toBeTruthy()
    expect(screen.getByText('Saldo').nextElementSibling?.className).toContain('text-xl')
    expect(screen.getByText('Saiu no mês').nextElementSibling?.className).toContain('text-sm')
    expect(screen.getAllByText(/Saldo do dia/).length).toBe(3)
    const mercado = screen.getByText('MERCADO CENTRAL').closest('li') as HTMLElement
    expect(within(mercado).getByRole('button', { name: /Mercado/ })).toBeTruthy()
    const fatura = screen.getByText('PGTO FATURA').closest('li') as HTMLElement
    expect(within(fatura).queryByRole('button')).toBeNull()
    expect(within(fatura).getByText(/não conta como gasto/)).toBeTruthy()
    expect(within(screen.getByText('SALARIO').closest('li') as HTMLElement).getByText(/^\+/)).toBeTruthy()
  })
  it('mostra a observação escrita na compra', () => {
    render(<PainelExtrato conta={conta} extrato={montarExtrato(dados, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado']} />)
    const linha = screen.getByText('PIX CELULAR').closest('li') as HTMLElement
    expect(within(linha).getByText('celular da Giselle')).toBeTruthy()
  })
  it('navega entre os meses mantendo a conta, sem seta de voltar extra ao lado do menu', () => {
    render(<PainelExtrato conta={conta} extrato={montarExtrato(dados, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={[]} />)
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas/extrato?mes=2026-10&conta=c1')
    expect(screen.queryByRole('link', { name: /^Voltar/ })).toBeNull()
  })
  it('sem movimentações, explica', () => {
    render(<PainelExtrato conta={conta} extrato={montarExtrato([], '2026-10', 600)} mes="2026-10" mesAtual="2026-11" grupos={[]} />)
    expect(screen.getByText(/Nenhuma movimentação/)).toBeTruthy()
  })
})

describe('PainelExtrato: dinheiro da casa', () => {
  it('oferece "Não foi gasto?" nas movimentações do banco e usa as contas Dinheiro como destino do saque', () => {
    const extrato = montarExtrato([tx({ id: 'p', descricao: 'Transferência enviada pelo Pix|Giselle G', valor: -50, categoria: 'Transfers' })], '2026-11', null)
    render(<PainelExtrato conta={{ id: 'c1', nome: 'Nubank', finalNumero: null, saldo: 0, atualizadaEm: '2026-11-28T12:00:00Z' }} extrato={extrato} mes="2026-11" mesAtual="2026-11" grupos={['Mercado']} destinos={[{ id: 'd1', nome: 'Dinheiro' }]} />)
    expect(screen.getAllByRole('button', { name: /Não foi gasto\?/ }).length).toBe(1)
  })
  it('entrada não oferece "Não foi gasto?" nem "É renda"; quem já tem a marca antiga segue contando como renda', () => {
    const salario = tx({ id: 's', descricao: 'Transferência Recebida|CELIO ROBERTO R', valor: 2969.23, tipo: 'CREDIT', categoria: 'Same person transfer', data: '2026-11-03T16:00:00Z' })
    render(<PainelExtrato conta={conta} extrato={montarExtrato([salario, ...dados], '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Outros']} />)
    const linha = within(screen.getAllByText(/CELIO ROBERTO R/)[0].closest('li') as HTMLElement)
    expect(linha.queryByRole('button', { name: /É renda|Tirar de renda|Não foi gasto/ })).toBeNull()
  })
})

describe('PainelExtrato: categoria de renda', () => {
  const entradas = [
    tx({ id: 'e1', descricao: 'EMPRESA X', valor: 3000, tipo: 'CREDIT', categoria: 'Transfers', data: '2026-11-03T16:00:00Z' }),
    tx({ id: 'e2', descricao: 'Transferência Recebida|FULANO', valor: 2000, tipo: 'CREDIT', categoria: 'Same person transfer', data: '2026-11-04T16:00:00Z' }),
    tx({ id: 'g1', descricao: 'MERCADO', valor: -50, data: '2026-11-05T16:00:00Z' }),
  ]
  const regras = [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' as const }]
  const montar = () => render(<PainelExtrato conta={conta} extrato={montarExtrato(entradas, '2026-11', 600, regras)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado']} gruposRenda={['Salário', 'Rendimentos']} />)

  it('a entrada mostra a categoria de renda para mudar; o gasto continua com a de gasto', () => {
    montar()
    expect(within(screen.getByText('EMPRESA X').closest('li') as HTMLElement).getByRole('button', { name: /Salário/ })).toBeTruthy()
    expect(within(screen.getByText('MERCADO').closest('li') as HTMLElement).getByRole('button', { name: /Mercado/ })).toBeTruthy()
  })

  it('transferência da mesma pessoa ainda não marcada: oferece "Dar categoria de renda" e mantém o aviso, sem o botão "É renda"', () => {
    montar()
    const linha = screen.getByText('Transferência Recebida|FULANO').closest('li') as HTMLElement
    expect(within(linha).getByRole('button', { name: /Dar categoria de renda/ })).toBeTruthy()
    expect(within(linha).getByText(/Entre contas suas/)).toBeTruthy()
    expect(within(linha).queryByRole('button', { name: /É renda/ })).toBeNull()
  })

  describe('É uma conta a pagar?', () => {
    const dadosConta = { hoje: '2026-11-10', ligadas: [], abertas: [] }
    const render1 = (ligadas: string[] = [], lista = dados) =>
      render(<PainelExtrato conta={conta} extrato={montarExtrato(lista, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado', 'Outros']} contaDaSaida={{ ...dadosConta, ligadas }} />)

    it('só os gastos ganham o botão (não a entrada nem o pagamento de fatura)', () => {
      render1()
      expect(screen.getAllByRole('button', { name: /É uma conta a pagar\?/ })).toHaveLength(2)
      expect(screen.getByRole('button', { name: /É uma conta a pagar\? em MERCADO CENTRAL/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /É uma conta a pagar\? em SALARIO/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /É uma conta a pagar\? em PGTO FATURA/ })).toBeNull()
    })
    it('gasto já ligado a uma conta não mostra o botão', () => {
      render1(['a'])
      expect(screen.queryByRole('button', { name: /É uma conta a pagar\? em MERCADO CENTRAL/ })).toBeNull()
    })
    it('sem os dados das contas (tela antiga), não aparece', () => {
      render(<PainelExtrato conta={conta} extrato={montarExtrato(dados, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado', 'Outros']} />)
      expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
    })
    it('gasto escondido ou oculto por mim não vira conta', () => {
      render1([], [tx({ id: 'r', descricao: 'SURPRESA', valor: -80, reservada: true }), tx({ id: 'o', descricao: 'PRESENTE', valor: -90, ocultaAte: '2026-12-25' })])
      expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
    })
  })

  it('oferece "Esse gasto é de outro mês" só nas saídas do banco e mostra o mês escolhido', () => {
    const lista = [...dados, tx({ id: 'v', descricao: 'PIX VIAGEM', valor: -1500, data: '2026-11-08T15:00:00Z', mesCompetencia: '2026-10' })]
    render(<PainelExtrato conta={conta} extrato={montarExtrato(lista, '2026-11', 600)} mes="2026-11" mesAtual="2026-11" grupos={['Mercado', 'Outros']} />)
    // MERCADO CENTRAL, PIX CELULAR: oferecem; SALARIO e PGTO FATURA: não; PIX VIAGEM: já movido (mostra o mês e o desfazer).
    expect(screen.getAllByRole('button', { name: /Esse gasto é de outro mês/ })).toHaveLength(2)
    expect(screen.getByText(/Conta em outubro de 2026/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Voltar para o mês real/ })).toBeTruthy()
  })
})
