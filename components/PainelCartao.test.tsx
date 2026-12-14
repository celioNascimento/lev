import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PainelCartao } from './PainelCartao'
import { montarPainelCartao } from '@/lib/financas/cartao'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ criarContaDaSaidaAcao: vi.fn(), vincularAoExtratoAcao: vi.fn(), dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), confirmarFaturaAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn(), salvarFaturaMesAcao: vi.fn(), apagarFaturaMesAcao: vi.fn(), colocarCompraNaFaturaAcao: vi.fn(), voltarCompraAoPadraoAcao: vi.fn(), marcarFaturaPagaAcao: vi.fn(), desmarcarFaturaPagaAcao: vi.fn(), escolherMesFaturaAcao: vi.fn() }))

const compra = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'LOJA', valor: 50, tipo: 'DEBIT',
  data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'CREDIT', ...o,
})
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04, fechamento: null, vencimento: null }
const dados = [compra({ descricao: 'SUPER 1', valor: 120 }), compra({ descricao: 'FARMA 2/4', valor: 300, categoria: 'Pharmacy' })]

describe('PainelCartao', () => {
  it('o resumo mostra fatura, limite e parcelas; as compras ficam na tela própria, com um botão para ela', () => {
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText('Fatura atual do cartão')).toBeTruthy()
    expect(screen.getAllByText(/3\.405,96/).length).toBeGreaterThan(0)
    expect(screen.getByText(/ainda vão chegar/)).toBeTruthy()
    expect(screen.getByText(/passa da fatura/)).toBeTruthy()
    // Nada de lista de compras aqui: só o botão que leva a ela.
    expect(screen.queryByText('FARMA 2/4', { selector: 'span.block' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Compras de novembro' })).toBeNull()
    const botao = screen.getByRole('link', { name: /Ver as compras de novembro/ })
    expect(botao.getAttribute('href')).toBe('/contas/cartao/compras?mes=2026-11')
    expect(botao.textContent).toMatch(/2 compras/)
  })
  it('a tela de compras mostra a lista por dia, as parcelas e o título "Compras do cartão", sem o resumo', () => {
    render(<PainelCartao tela="compras" painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Compras do cartão' })).toBeTruthy()
    expect(screen.getByText('FARMA 2/4', { selector: 'span.block' })).toBeTruthy()
    expect(screen.getByText(/parcela 2 de 4/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Compras de novembro' })).toBeTruthy()
    expect(screen.queryByText(/ainda vão chegar/)).toBeNull()
    expect(screen.queryByRole('region', { name: 'Gastos por categoria' })).toBeNull()
    // Volta para o cartão, no mesmo mês.
    expect(screen.getByRole('link', { name: /Voltar ao cartão/ }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11')
  })
  it('o resumo mostra só as 5 maiores categorias e um link para ver todas', () => {
    const grupos = ['Groceries', 'Pharmacy', 'Restaurants', 'Transport', 'Shopping', 'Travel', 'Education']
    const muitas = grupos.map((categoria, i) => compra({ descricao: `COMPRA ${i}`, valor: 100 + i, categoria }))
    render(<PainelCartao painel={montarPainelCartao(muitas, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    const analise = within(screen.getByRole('region', { name: 'Gastos por categoria' }))
    const total = montarPainelCartao(muitas, '2026-11', null).grupos.length
    if (total > 5) {
      expect(analise.getAllByRole('link')).toHaveLength(6)
      expect(analise.getByRole('link', { name: `Ver todas as ${total} categorias` }).getAttribute('href')).toBe('/contas/cartao/compras?mes=2026-11')
    } else {
      expect(analise.queryByRole('link', { name: /Ver todas as/ })).toBeNull()
    }
  })
  it('o hambúrguer abre as categorias do mês com total, e cada uma filtra as compras', async () => {
    render(<PainelCartao tela="compras" painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Categorias' }))
    const menu = within(screen.getByRole('dialog', { name: 'Categorias do mês' }))
    const saude = menu.getByRole('link', { name: /^Saúde/ })
    expect(saude.getAttribute('href')).toBe('/contas/cartao/compras?mes=2026-11&grupo=Sa%C3%BAde')
    expect(saude.textContent).toMatch(/300,00/)
    expect(menu.getByRole('link', { name: 'Todas as compras' }).getAttribute('href')).toBe('/contas/cartao/compras?mes=2026-11')
    // Linhas grandes o bastante para o dedo.
    expect(saude.className).toContain('min-h-12')
    await userEvent.click(saude)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('com uma categoria ativa, mostra só ela e um jeito de voltar', () => {
    render(<PainelCartao tela="compras" painel={montarPainelCartao(dados, '2026-11', 'Saúde')} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo="Saúde" />)
    expect(screen.getByText('Só em')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todas' }).getAttribute('href')).toBe('/contas/cartao/compras?mes=2026-11')
    expect(screen.queryByText('SUPER 1', { selector: 'span.block' })).toBeNull()
    expect(screen.getByText('FARMA 2/4', { selector: 'span.block' })).toBeTruthy()
  })
  it('mostra a observação da compra', () => {
    render(<PainelCartao tela="compras" painel={montarPainelCartao([compra({ descricao: 'LOJA X', nota: 'presente da Giselle' })], '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText('presente da Giselle')).toBeTruthy()
  })
  it('sem compras, explica', () => {
    render(<PainelCartao tela="compras" painel={montarPainelCartao([], '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText(/Nenhuma compra no cartão/)).toBeTruthy()
  })
  it('com a fatura do mês, o topo mostra o total do app e a lista vira "Compras da fatura"', () => {
    const fatura = {
      conferencia: { mes: '2026-11', totalApp: 3402.86, fechamento: '2026-10-31', vencimento: '2026-11-07', soma: 420, diferenca: 2982.86, situacao: 'falta' as const, status: 'aberta' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: { total: 3402.86, fechamento: null, vencimento: null }, sugestaoPluggy: 3405.96,
    }
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} fatura={fatura} />)
    // A barra do topo fica só com o título e o mês; o número da fatura mora no card.
    expect(screen.getByRole('heading', { name: /Detalhes do cartão/ })).toBeTruthy()
    expect(screen.getByText('Fatura de novembro')).toBeTruthy()
    expect(screen.getByRole('img', { name: '62% do limite usado' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver as compras da fatura de novembro/ })).toBeTruthy()
    expect(screen.getAllByText(/3\.402,86/).length).toBeGreaterThan(0)
  })
  it('fatura que fechou sem total do app: mostra o card para confirmar, antes do cartão', () => {
    const fatura = {
      conferencia: { mes: '2026-12', totalApp: null, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 420, diferenca: null, situacao: 'sem_total' as const, status: 'fechada' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: null, sugestaoPluggy: null,
      confirmacao: { fechamento: '2026-11-30', somaFatura: 420, itens: [{ id: 'x1', descricao: 'LOJA TESTE', valor: 20, dia: '2026-11-29', atual: '2026-12', padrao: '2026-12', ajustada: false }] },
    }
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-12', null)} cartoes={[cartao]} mes="2026-12" mesAtual="2026-12" grupo={null} fatura={fatura} />)
    const card = screen.getByRole('region', { name: 'Confirmar a fatura que fechou' })
    expect(within(card).getByRole('heading', { name: 'Confirme a fatura de dezembro' })).toBeTruthy()
    expect(within(card).getByRole('checkbox', { name: /LOJA TESTE/ })).toBeTruthy()
    expect(card.compareDocumentPosition(screen.getByRole('region', { name: 'Cartão Cartão' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('sem pendência de confirmação, o card não aparece', () => {
    const fatura = {
      conferencia: { mes: '2026-12', totalApp: 420, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 420, diferenca: 0, situacao: 'confere' as const, status: 'fechada' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: { total: 420, fechamento: '2026-11-30', vencimento: null }, sugestaoPluggy: null,
    }
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-12', null)} cartoes={[cartao]} mes="2026-12" mesAtual="2026-12" grupo={null} fatura={fatura} />)
    expect(screen.queryByRole('region', { name: 'Confirmar a fatura que fechou' })).toBeNull()
  })
  it('sem total digitado, o topo mostra o valor do banco para a fatura aberta', () => {
    const fatura = {
      conferencia: { mes: '2026-11', totalApp: null, fechamento: '2026-10-31', vencimento: '2026-11-07', soma: 420, diferenca: null, situacao: 'sem_total' as const, status: 'aberta' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: null, sugestaoPluggy: 3405.96,
    }
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} fatura={fatura} />)
    expect(screen.queryByText(/Valor informado pelo banco/)).toBeNull()
    expect(screen.getAllByText(/3\.405,96/).length).toBeGreaterThan(0)
  })
  it('tem quatro atalhos (compras, conferência, faturas e análise) logo depois do card; o Conferir leva à conferência do mês da tela', () => {
    const fatura = {
      conferencia: { mes: '2026-11', totalApp: 3402.86, fechamento: '2026-10-31', vencimento: '2026-11-07', soma: 3402.86, diferenca: 0, situacao: 'confere' as const, status: 'aberta' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: { total: 3402.86, fechamento: null, vencimento: null }, sugestaoPluggy: null, hoje: '2026-11-29', pagaEm: null,
    }
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} fatura={fatura} faturas={[{ mes: '2026-11', valor: 3402.86, status: 'aberta' }]} />)
    const atalhos = within(screen.getByRole('navigation', { name: 'Atalhos do cartão' }))
    expect(atalhos.getByRole('link', { name: 'Compras' }).getAttribute('href')).toBe('/contas/cartao/c1/compras?mes=2026-11')
    expect(atalhos.getByRole('button', { name: 'Faturas' })).toBeTruthy()
    expect(document.getElementById('compras')).toBeNull()
    // A faixa de faturas saiu da tela: as faturas abrem numa folha pelo atalho.
    expect(document.getElementById('faturas')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Faturas' })).toBeNull()
    expect(atalhos.getByRole('link', { name: 'Conferir' }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?cartao=c1&mes=2026-11')
    expect(document.getElementById('conferir')).toBeNull()
    expect(atalhos.getByRole('link', { name: 'Analisar' }).getAttribute('href')).toBe('#analise')
    // Os atalhos vêm depois do card, fora da barra do topo.
    expect(within(screen.getByRole('banner')).queryByRole('navigation', { name: 'Atalhos do cartão' })).toBeNull()
    const atalhosNav = within(screen.getByRole('main')).getByRole('navigation', { name: 'Atalhos do cartão' })
    expect(atalhosNav).toBeTruthy()
    expect(within(atalhosNav).getAllByRole('link')).toHaveLength(3)
    expect(within(atalhosNav).getAllByRole('button')).toHaveLength(1)
    const cardDoCartao = screen.getByRole('region', { name: /^Cartão / })
    expect(cardDoCartao.compareDocumentPosition(atalhosNav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // O título agora fica na barra, junto do mês.
    expect(screen.getByRole('heading', { level: 1, name: /Detalhes do cartão/ })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Conferir com o app do cartão' })).toBeNull()
  })
  it('mostra os pagamentos de fatura do mês com a pergunta do mês', () => {
    const pagamentos = [{ id: 'p1', dia: '2026-10-31', valor: 2587.67, mesPago: '2026-10', mesFatura: '2026-11', mesSugerido: '2026-11', confirmado: false, cartaoId: null }]
    render(<PainelCartao painel={montarPainelCartao([], '2026-11', null)} cartoes={[]} mes="2026-11" mesAtual="2026-11" grupo={null} pagamentos={pagamentos} />)
    expect(screen.getByText('Faturas pagas')).toBeTruthy()
    expect(screen.getByText('Conta paga em outubro ou novembro?')).toBeTruthy()
  })
})

describe('PainelCartao: compra em dólar estimada', () => {
  it('mostra "≈" no valor e o original em dólar', () => {
    const t = compra({ descricao: 'Loja Dólar', valor: 119, estimativa: { moeda: 'USD', original: 20, cotacao: 5.95 } })
    render(<PainelCartao tela="compras" painel={montarPainelCartao([t], '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText(/US\$ 20,00, valor estimado/)).toBeTruthy()
    expect(screen.getByText(/^≈\s*R\$\s*119,00/)).toBeTruthy()
  })
})

describe('PainelCartao: dias recolhíveis', () => {
  const doisDias = [
    compra({ descricao: 'LOJA NOVA 1', valor: 30, data: '2026-11-20T15:00:00Z' }),
    compra({ descricao: 'LOJA NOVA 2', valor: 20, data: '2026-11-20T16:00:00Z' }),
    compra({ descricao: 'LOJA VELHA', valor: 40, data: '2026-11-10T15:00:00Z' }),
  ]
  const abrir = (grupo: string | null = null) => {
    const { container } = render(<PainelCartao tela="compras" painel={montarPainelCartao(doisDias, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={grupo} />)
    return Array.from(container.querySelectorAll('section#compras details.group')) as HTMLDetailsElement[]
  }

  it('cada dia é um bloco; só o mais recente começa aberto', () => {
    const dias = abrir()
    expect(dias).toHaveLength(2)
    expect(dias[0].open).toBe(true)
    expect(dias[1].open).toBe(false)
  })
  it('o título do dia mostra quantas compras e o total, mesmo fechado', () => {
    const [recente, antigo] = abrir()
    const titulo = (d: HTMLElement) => within(d.querySelector('summary') as HTMLElement)
    expect(titulo(recente).getByText('2 compras')).toBeTruthy()
    expect(titulo(recente).getByText(/50,00/)).toBeTruthy()
    expect(titulo(antigo).getByText('1 compra')).toBeTruthy()
    expect(titulo(antigo).getByText(/40,00/)).toBeTruthy()
  })
  it('as compras de um dia fechado continuam na página e abrem ao tocar no título', async () => {
    const [, antigo] = abrir()
    expect(within(antigo).getByText('LOJA VELHA')).toBeTruthy()
    await userEvent.click(within(antigo).getByText('1 compra'))
    expect(antigo.open).toBe(true)
  })
  it('com filtro de categoria todos os dias começam abertos', () => {
    const dias = abrir('Groceries')
    expect(dias.length).toBeGreaterThan(0)
    for (const d of dias) expect(d.open).toBe(true)
  })

  it('a análise lista os gastos por categoria, com ícone, e cada linha filtra as compras daquela categoria', () => {
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    const analise = within(screen.getByRole('region', { name: 'Gastos por categoria' }))
    const links = analise.getAllByRole('link')
    expect(links.length).toBeGreaterThan(0)
    expect(links[0].getAttribute('href')).toMatch(/^\/contas\/cartao\/compras\?mes=2026-11&grupo=.+$/)
  })
  it('o mês fica numa linha própria abaixo da barra; a barra mostra o título', () => {
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    const barra = within(screen.getByRole('banner'))
    expect(barra.getByRole('heading', { level: 1, name: 'Detalhes do cartão' })).toBeTruthy()
    expect(barra.getByRole('link', { name: 'Mês anterior' })).toBeTruthy()
  })

  it('Faturas abre uma folha com as faturas; escolher uma leva à conferência daquele mês', async () => {
    const fatura = {
      conferencia: { mes: '2026-11', totalApp: 3402.86, fechamento: '2026-10-31', vencimento: '2026-11-07', soma: 3402.86, diferenca: 0, situacao: 'confere' as const, status: 'aberta' as const, compras: [], vizinhas: [] },
      contaId: 'c1', digitada: { total: 3402.86, fechamento: null, vencimento: null }, sugestaoPluggy: null, hoje: '2026-11-29', pagaEm: null,
    }
    const faturas = [{ mes: '2026-09', valor: 1800, status: 'paga' as const }, { mes: '2026-10', valor: 2587.67, status: 'paga' as const }, { mes: '2026-11', valor: 3402.86, status: 'aberta' as const }]
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} fatura={fatura} faturas={faturas} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Faturas' }))
    const folha = within(screen.getByRole('dialog', { name: 'Faturas' }))
    const links = folha.getAllByRole('link')
    // A mais recente primeiro.
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/contas/configuracoes/conferir-fatura?cartao=c1&mes=2026-11',
      '/contas/configuracoes/conferir-fatura?cartao=c1&mes=2026-10',
      '/contas/configuracoes/conferir-fatura?cartao=c1&mes=2026-09',
    ])
    expect(folha.getByRole('link', { name: 'Conferir a fatura de outubro de 2026' }).textContent).toMatch(/2\.587,67/)
    await userEvent.click(folha.getByRole('link', { name: 'Conferir a fatura de setembro de 2026' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('PainelCartao: atalhos no ⋮', () => {
  it('o ⋮ leva às datas do cartão e à importação (a conferência já tem atalho no topo)', async () => {
    const u = userEvent.setup()
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.queryByRole('region', { name: 'Cuidar do cartão' })).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: /^Cartão: fechamento e vencimento/ }).getAttribute('href')).toBe('/contas/configuracoes/cartao')
    expect(menu.getByRole('link', { name: /^Importar extratos/ }).getAttribute('href')).toBe('/contas/importar')
    expect(menu.queryByRole('link', { name: /^Conferir fatura/ })).toBeNull()
  })
})
