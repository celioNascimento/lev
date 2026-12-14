import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PainelMes } from './PainelMes'
import { montarPainel } from '@/lib/financas/painel'
import { resumoCaixa } from '@/lib/financas/caixa'
import { resumoDeRenda } from '@/lib/financas/renda'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn(), escolherMesFaturaAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
const CFG = { fechamento: null, vencimento: 7 }
// Os quatro números do mês, como a tela de verdade os calcula.
const caixaDe = (dados: TransacaoBruta[], mes = '2026-11', aberta: number | null = null) => resumoCaixa(dados, mes, '2026-11-28', CFG, aberta)
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04, fechamento: null, vencimento: null }

describe('PainelMes', () => {
  it('mostra a sobra no topo, as categorias e um atalho para o cartão', () => {
    const dados = [tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' }), tx({ valor: -250 })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Sobrou no mês')).toBeTruthy()
    expect(screen.getAllByText(/750,00/).length).toBeGreaterThan(0)
    expect(screen.getByText('Mercado')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Resultado do mês' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Cartões de crédito/ }).getAttribute('href')).toBe('/contas/cartao')
  })
  it('dá para avançar até 12 meses à frente, e não além', () => {
    const painel = montarPainel([], '2026-11')
    const { rerender } = render(<PainelMes painel={painel} caixa={caixaDe([])} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByRole('link', { name: 'Próximo mês' }).getAttribute('href')).toBe('/contas?mes=2026-12')
    rerender(<PainelMes painel={painel} caixa={caixaDe([])} cartoes={[]} mes="2027-11" mesAtual="2026-11" />)
    expect(screen.queryByRole('link', { name: 'Próximo mês' })).toBeNull()
  })
  it('o resultado do mês mostra só o que sobrou e a regra do cartão; entrou, saiu e fatura vivem nas fichas', () => {
    const dados = [tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' }), tx({ valor: -80 }), tx({ descricao: 'Pagamento de fatura', valor: -300, categoria: 'Transfers', data: '2026-11-03T15:00:00Z' })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    const conta = within(screen.getByRole('region', { name: 'Resultado do mês' }))
    expect(conta.getByText('Sobrou').nextElementSibling?.textContent).toMatch(/620,00/)
    expect(conta.getByText(/O cartão conta no mês em que a fatura vence/)).toBeTruthy()
    // Não repete os números das fichas.
    expect(screen.queryByText('Saiu da conta')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Como chegamos nisso' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas?mes=2026-10')
  })
  it('fatura ainda não paga: mostra o valor em aberto e o vencimento', () => {
    render(<PainelMes painel={montarPainel([], '2026-12')} caixa={caixaDe([], '2026-12', 3405.96)} cartoes={[cartao]} mes="2026-12" mesAtual="2026-11" proximoVencimento="2026-12-07" />)
    expect(screen.getByText(/em aberto, vence 07\/12/)).toBeTruthy()
    expect(screen.getByText('Faltou no mês')).toBeTruthy()
  })
  it('a aba Mês não mostra mais "Faturas pagas" nem a pergunta do mês (ela está na tela do cartão)', () => {
    const dados = [tx({ descricao: 'Pagamento de fatura', valor: -2587.67, categoria: 'Transfers', data: '2026-10-31T15:00:00Z' })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.queryByText('Faturas pagas')).toBeNull()
    expect(screen.queryByText('Conta paga em outubro ou novembro?')).toBeNull()
  })
  it('o topo mostra os saldos inicial, atual e previsto, nessa ordem, no lugar do número grande', () => {
    const saldos = { inicial: 200, atual: 107.22, previsto: -3298.74, noFimDoMes: false }
    render(<PainelMes painel={montarPainel([], '2026-11')} caixa={caixaDe([])} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" saldos={saldos} />)
    const topo = within(screen.getByLabelText('Saldos das contas'))
    const rotulos = topo.getAllByRole('term').map((t) => t.textContent)
    expect(rotulos).toEqual(['Saldo inicial', 'Saldo atual', 'Saldo previsto'])
    expect(topo.getByText(/107,22/)).toBeTruthy()
    expect(topo.getByText(/3\.298,74/)).toBeTruthy()
    expect(screen.queryByText('Sobrou no mês')).toBeNull()
  })
  it('mês que já acabou: só inicial e saldo no fim, sem previsto', () => {
    const saldos = { inicial: 385, atual: 285, previsto: null, noFimDoMes: true }
    render(<PainelMes painel={montarPainel([], '2026-10')} caixa={caixaDe([], '2026-10')} cartoes={[]} mes="2026-10" mesAtual="2026-11" saldos={saldos} />)
    const topo = within(screen.getByLabelText('Saldos das contas'))
    expect(topo.getAllByRole('term').map((t) => t.textContent)).toEqual(['Saldo inicial', 'Saldo no fim'])
  })
  it('avisa quando faltou dinheiro', () => {
    const dados = [tx({ valor: -80, categoria: 'Pharmacy' })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Faltou no mês')).toBeTruthy()
  })
  it('lista o que precisa de revisão', () => {
    const dados = [tx({ valor: -30, categoria: null, descricao: 'MISTERIO LTDA' })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('MISTERIO LTDA')).toBeTruthy()
  })
  it('só compara com o mês passado quando a categoria já existia', () => {
    const dados = [
      tx({ valor: -100 }),
      tx({ valor: -60, data: '2026-10-05T15:00:00Z' }),
      tx({ valor: -80, categoria: 'Pharmacy' }),
    ]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getAllByText(/mês passado/)).toHaveLength(1)
  })
})

describe('seletor do mês', () => {
  it('mostra o mês e o ano, com as setas como links de 44 px', () => {
    const dados = [tx({ valor: -250 })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" />)
    const nav = within(screen.getByRole('navigation', { name: 'Escolher o mês' }))
    expect(nav.getByText('Novembro')).toBeTruthy()
    expect(nav.getByText('2026')).toBeTruthy()
    expect(nav.getByRole('link', { name: 'Mês anterior' }).className).toMatch(/size-11/)
  })

  it('no mês atual mostra o cartão em andamento; em outro mês, não', () => {
    const dados = [tx({ valor: -10 })]
    const andamento = { mes: '2026-12', fecha: '2026-11-30', vence: '2026-12-07', total: 80, quantidade: 1, porDia: [{ dia: '2026-11-29', subtotal: 80, compras: [{ id: 'x', descricao: 'LOJA NOVA', grupo: 'Mercado', valor: 80, dia: '2026-11-29', parcela: null }] }] }
    const { rerender } = render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" andamento={andamento} />)
    expect(within(screen.getByRole('region', { name: 'Cartão em andamento' })).getByRole('link', { name: 'Ver a compra no cartão' })).toBeTruthy()
    rerender(<PainelMes painel={montarPainel(dados, '2026-10')} caixa={caixaDe(dados, '2026-10')} cartoes={[cartao]} mes="2026-10" mesAtual="2026-11" andamento={andamento} />)
    expect(screen.queryByRole('region', { name: 'Cartão em andamento' })).toBeNull()
  })
})

describe('PainelMes: De onde veio o dinheiro', () => {
  const dados = [
    tx({ descricao: 'EMPRESA X', valor: 4000, tipo: 'CREDIT', categoria: 'Transfers' }),
    tx({ descricao: 'Pix amigo', valor: 300, tipo: 'CREDIT', categoria: 'Transfers' }),
    tx({ valor: -250 }),
  ]
  const regras = [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' as const }]
  const montar = (renda: ReturnType<typeof resumoDeRenda> | null) =>
    render(<PainelMes painel={montarPainel(dados, '2026-11', regras)} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" renda={renda} />)

  it('mostra as categorias de renda com link para as entradas e avisa quantas faltam classificar', () => {
    montar(resumoDeRenda(dados, '2026-11', regras))
    const card = within(screen.getByRole('region', { name: 'Entradas por categoria' }))
    expect(card.getByRole('link', { name: 'Ver as entradas de Salário' }).getAttribute('href')).toBe('/contas/renda?categoria=Sal%C3%A1rio&mes=2026-11')
    expect(card.getByRole('link', { name: 'Ver as entradas de Sem categoria' }).getAttribute('href')).toBe('/contas/renda?categoria=Sem%20categoria&mes=2026-11')
    expect(card.getByText(/1 entrada ainda sem categoria/)).toBeTruthy()
    expect(card.getAllByText(/4\.000,00/).length).toBeGreaterThan(0)
  })

  it('a soma das categorias é o "Entrou" do mês', () => {
    const resumo = resumoDeRenda(dados, '2026-11', regras)
    expect(resumo.total).toBe(4300)
    expect(Math.round(resumo.porCategoria.reduce((soma, c) => soma + c.total, 0) * 100) / 100).toBe(4300)
  })

  it('sem aviso quando tudo tem categoria, e sem o card quando não vem o resumo', () => {
    const tudo = [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' as const }, { grupo: 'Outras rendas', contem: 'pix amigo', natureza: 'renda' as const }]
    const { unmount } = montar(resumoDeRenda(dados, '2026-11', tudo))
    expect(screen.queryByText(/ainda sem categoria/)).toBeNull()
    unmount()
    montar(null)
    expect(screen.queryByRole('region', { name: 'Entradas por categoria' })).toBeNull()
  })

  it('mês sem entradas avisa', () => {
    montar(resumoDeRenda([], '2026-11', []))
    expect(screen.getByText('Nenhuma entrada registrada neste mês.')).toBeTruthy()
  })
})

describe('PainelMes: atalhos no ⋮', () => {
  it('o ⋮ leva a Analisar e Cuidar dos dados, e a tela não termina mais com cards de atalhos', async () => {
    const u = userEvent.setup()
    render(<PainelMes painel={montarPainel([], '2026-11')} caixa={caixaDe([])} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.queryByRole('region', { name: 'Analisar' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Cuidar dos dados' })).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: /^Orçamentos por categoria/ }).getAttribute('href')).toBe('/contas/orcamentos')
    expect(menu.getByRole('link', { name: /^Tags/ }).getAttribute('href')).toBe('/contas/tags')
    expect(menu.getByRole('link', { name: /^Categorias/ }).getAttribute('href')).toBe('/contas/categorias')
    expect(menu.getByRole('link', { name: /^Lançar gasto ou entrada à mão/ }).getAttribute('href')).toBe('/contas/lancamento')
    expect(menu.getByRole('link', { name: /^Conferir lançamentos/ }).getAttribute('href')).toBe('/contas/conferencia')
    expect(menu.getByRole('link', { name: /^Importar extratos/ }).getAttribute('href')).toBe('/contas/importar')
    expect(menu.getByRole('link', { name: /^Adicionar outro banco/ }).getAttribute('href')).toBe('/contas/configuracoes/adicionar-banco')
  })
})

describe('PainelMes: barras comparam este mês com o passado', () => {
  const dados = [
    tx({ valor: -777.77, data: '2026-10-10T15:00:00Z', descricao: 'POSTO ANTIGO' }),
    tx({ valor: -15, descricao: 'POSTO NOVO' }),
    tx({ descricao: 'EMPRESA X', valor: 3000, tipo: 'CREDIT', categoria: 'Transfers', data: '2026-10-05T15:00:00Z' }),
    tx({ descricao: 'EMPRESA X', valor: 4000, tipo: 'CREDIT', categoria: 'Transfers' }),
  ]
  const regras = [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' as const }]
  const rendaAnterior = Object.fromEntries(resumoDeRenda(dados, '2026-10', regras).porCategoria.map((c) => [c.categoria, c.total]))

  it('a barra de gasto não vem cheia quando o gasto caiu: as duas barras usam a mesma escala e há legenda', () => {
    render(<PainelMes painel={montarPainel(dados, '2026-11', regras)} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" renda={resumoDeRenda(dados, '2026-11', regras)} rendaAnterior={rendaAnterior} />)
    const card = screen.getByRole('region', { name: 'Gastos por categoria' })
    expect(within(card).getByText('Mês passado')).toBeTruthy()
    const larguras = [...card.querySelectorAll<HTMLElement>('[style]')].map((e) => e.style.width).filter((w) => w.endsWith('%')) // o ícone da categoria também tem style, mas em px
    expect(parseFloat(larguras[0])).toBeLessThan(5) // este mês (R$ 15)
    expect(larguras[1]).toBe('100%') // mês passado (R$ 777,77) é a referência
    expect(within(card).getByText(/762,77 a menos que no mês passado/)).toBeTruthy()
  })

  it('a renda compara do mesmo jeito', () => {
    render(<PainelMes painel={montarPainel(dados, '2026-11', regras)} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" renda={resumoDeRenda(dados, '2026-11', regras)} rendaAnterior={rendaAnterior} />)
    const card = screen.getByRole('region', { name: 'Entradas por categoria' })
    expect(within(card).getByText('Mês passado')).toBeTruthy()
    expect(within(card).getByText(/1\.000,00 a mais que no mês passado/)).toBeTruthy()
  })

  it('sem dados do mês passado, não há legenda nem barra cinza', () => {
    const so = [tx({ valor: -15, descricao: 'POSTO NOVO' })]
    render(<PainelMes painel={montarPainel(so, '2026-11')} caixa={caixaDe(so)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    const card = screen.getByRole('region', { name: 'Gastos por categoria' })
    expect(within(card).queryByText('Mês passado')).toBeNull()
    expect([...card.querySelectorAll<HTMLElement>('[style]')].filter((e) => e.style.width.endsWith('%')).length).toBe(1)
  })
})

describe('PainelMes: primeiros passos', () => {
  it('conta nova, sem contas nem lançamentos, mostra por onde começar', () => {
    render(<PainelMes painel={montarPainel([], '2026-11')} caixa={caixaDe([])} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByRole('region', { name: 'Primeiros passos' })).toBeTruthy()
  })

  it('com algum lançamento, o convite some', () => {
    const dados = [tx({ valor: -15, descricao: 'POSTO NOVO' })]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.queryByRole('region', { name: 'Primeiros passos' })).toBeNull()
  })
})

describe('PainelMes: botão de lançar', () => {
  it('o botão + flutuante mora na barra de abas, não no painel do mês', () => {
    render(<PainelMes painel={montarPainel([], '2026-11')} caixa={caixaDe([])} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.queryAllByRole('link', { name: /Lançar gasto ou entrada à mão/ }).some((l) => l.className.includes('fixed'))).toBe(false)
  })
})

describe('PainelMes: resumo na aba e tela própria das categorias', () => {
  const gruposDeGasto = ['Mercado', 'Farmácia', 'Restaurante', 'Transporte', 'Lazer', 'Casa e contas', 'Educação']
  const dados = gruposDeGasto.map((g, i) => tx({ descricao: `COMPRA ${g}`, valor: -(100 + i * 10), categoria: ['Groceries', 'Pharmacy', 'Restaurants', 'Transport', 'Entertainment', 'Utilities', 'Education'][i] }))

  it('a aba mostra só as 5 maiores categorias e um link para ver todas na tela própria', () => {
    const painel = montarPainel(dados, '2026-11')
    render(<PainelMes painel={painel} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    const card = within(screen.getByRole('region', { name: 'Gastos por categoria' }))
    const total = painel.linhas.length
    if (total > 5) {
      expect(card.getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('/contas/categoria?'))).toHaveLength(5)
      expect(card.getByRole('link', { name: `Ver todas as ${total} categorias` }).getAttribute('href')).toBe('/contas/categorias-do-mes?mes=2026-11')
    } else {
      expect(card.queryByRole('link', { name: /Ver todas as/ })).toBeNull()
    }
  })
  it('a tela de categorias mostra todas, com voltar ao mês e o seletor de mês na própria rota', () => {
    const painel = montarPainel(dados, '2026-11')
    render(<PainelMes tela="categorias" painel={painel} caixa={caixaDe(dados)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Categorias do mês' })).toBeTruthy()
    const card = within(screen.getByRole('region', { name: 'Gastos por categoria' }))
    expect(card.getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('/contas/categoria?'))).toHaveLength(painel.linhas.length)
    expect(screen.getByRole('link', { name: /Voltar ao mês/ }).getAttribute('href')).toBe('/contas?mes=2026-11')
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas/categorias-do-mes?mes=2026-10')
    // Sem o resto da aba.
    expect(screen.queryByRole('region', { name: 'Resultado do mês' })).toBeNull()
  })
})
