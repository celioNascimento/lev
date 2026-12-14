import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelPrevisao } from './PainelPrevisao'
import { PainelCategoriaPrevista } from './PainelCategoriaPrevista'
import { ListaParcelas } from './ListaParcelas'
import type { Previsao } from '@/lib/financas/previsao'
import type { OrigemPrevista } from '@/lib/financas/previsao-categoria'

const previsao: Previsao = {
  mes: '2026-12',
  parcelas: [{ descricao: 'SOFA', grupo: 'Casa e contas', valor: 400, atual: 3, total: 3 }],
  totalParcelas: 400,
  totalReais: 0,
  totalProjetos: 0,
  projetos: [],
  totalMedia: 1200,
  saiDaConta: 700,
  fatura: 900,
  gastoPrevisto: 1600,
  renda: 5000,
  sobraPrevista: 3400,
  porGrupo: [
    { grupo: 'Mercado', parcelas: 0, reais: 0, media: 800, mediaConta: 500, mediaCartao: 300, total: 800 },
    { grupo: 'Casa e contas', parcelas: 400, reais: 0, media: 400, mediaConta: 200, mediaCartao: 200, total: 800 },
  ],
  mesesNaMedia: ['2026-09', '2026-10'],
}
const saldos = { inicial: 2000, previsto: 5400 }

describe('PainelPrevisao', () => {
  it('com saldos, o topo mostra o saldo inicial e o previsto, como o mês atual', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" saldos={saldos} />)
    expect(screen.getByText('Saldo inicial').nextElementSibling?.textContent).toMatch(/2\.000,00/)
    expect(screen.getByText('Saldo previsto').nextElementSibling?.textContent).toMatch(/5\.400,00/)
  })

  it('mostra os blocos: contas previstas, fatura, receitas e despesas na conta', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" saldos={saldos} />)
    const visao = within(screen.getByRole('region', { name: 'Visão geral prevista' }))
    expect(visao.getByText('Contas (previsto)').previousElementSibling?.textContent).toMatch(/5\.400,00/)
    expect(visao.getByText('Fatura do cartão').previousElementSibling?.textContent).toMatch(/900,00/)
    expect(visao.getByText('Receitas').previousElementSibling?.textContent).toMatch(/5\.000,00/)
    expect(visao.getByText('Despesas na conta').previousElementSibling?.textContent).toMatch(/700,00/)
  })

  it('sem saldos, mostra quanto deve sobrar no topo e não mostra o bloco de contas', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText('Previsão: deve sobrar')).toBeTruthy()
    expect(screen.getAllByText(/3\.400,00/).length).toBeGreaterThan(0)
    expect(screen.queryByText('Contas (previsto)')).toBeNull()
  })

  it('"Como chegamos nisso": deve entrar − sai da conta − fatura = deve sobrar', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" />)
    const como = within(screen.getByRole('region', { name: 'Como chegamos nisso' }))
    expect(como.getByText('Deve entrar').nextElementSibling?.textContent).toMatch(/5\.000,00/)
    expect(como.getByText('Deve sair da conta').nextElementSibling?.textContent).toMatch(/700,00/)
    expect(como.getByText('Fatura do cartão').nextElementSibling?.textContent).toMatch(/900,00/)
    expect(como.getByText('Deve sobrar').nextElementSibling?.textContent).toMatch(/3\.400,00/)
  })

  it('cada categoria é um link para a origem do valor, mantendo o mês', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByRole('link', { name: 'Ver de onde vem o previsto de Mercado' }).getAttribute('href')).toBe('/contas/categoria?grupo=Mercado&mes=2026-12')
    expect(screen.getAllByText(/parcela 3\/3/).length).toBeGreaterThan(0)
    expect(screen.getByText(/média dos últimos 2 meses/)).toBeTruthy()
  })

  it('sem renda, mostra o gasto previsto e convida a informar a renda', () => {
    render(<PainelPrevisao previsao={{ ...previsao, renda: null, sobraPrevista: null }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/Previsão de gastos em dezembro/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Informar renda' }).getAttribute('href')).toBe('/contas/saude')
    expect(screen.queryByText('Receitas')).toBeNull()
  })

  it('sem mês fechado, explica que só há parcelas', () => {
    render(<PainelPrevisao previsao={{ ...previsao, mesesNaMedia: [], totalMedia: 0 }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/Ainda não há um mês fechado/)).toBeTruthy()
  })

  it('mostra o que já foi comprado no cartão para a fatura', () => {
    render(<PainelPrevisao previsao={{ ...previsao, totalReais: 500, porGrupo: [{ ...previsao.porGrupo[0], reais: 500 }] }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/compras do cartão que já foram feitas/)).toBeTruthy()
    expect(screen.getByText(/500,00 já comprado/)).toBeTruthy()
  })
})

describe('PainelPrevisao: projetos', () => {
  const comProjetos: Previsao = {
    ...previsao,
    totalProjetos: 1000,
    projetos: [{ projetoId: 'p1', nome: 'Reforma', previsto: 3000, jaGasto: 2500, falta: 1000 }],
    gastoPrevisto: 2600,
    sobraPrevista: 2400,
  }

  it('sem projetos, não mostra bloco nem seção de projetos', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.queryByText('Projetos')).toBeNull()
    expect(screen.queryByRole('region', { name: 'O que ainda falta comprar' })).toBeNull()
  })

  it('com projetos, mostra o bloco, a linha em "Como chegamos nisso" e a lista com o que falta de cada projeto', () => {
    render(<PainelPrevisao previsao={comProjetos} mes="2026-12" mesAtual="2026-11" />)
    const visao = within(screen.getByRole('region', { name: 'Visão geral prevista' }))
    expect(visao.getByText('Projetos').previousElementSibling?.textContent).toMatch(/1\.000,00/)
    const lista = within(screen.getByRole('region', { name: 'O que ainda falta comprar' }))
    expect(lista.getByText('Reforma')).toBeTruthy()
    expect(lista.getByText(/Previsto R\$\s*3\.000,00, já comprado R\$\s*2\.500,00/)).toBeTruthy()
    expect(lista.getByRole('link', { name: 'Abrir o projeto Reforma' }).getAttribute('href')).toBe('/projetos/p1')
  })

  it('projeto sem compra marcada diz que nada foi comprado ainda', () => {
    render(<PainelPrevisao previsao={{ ...comProjetos, projetos: [{ projetoId: 'p1', nome: 'Reforma', previsto: 1000, jaGasto: 0, falta: 1000 }] }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/nada comprado ainda/)).toBeTruthy()
  })
})

const origem: OrigemPrevista = {
  mes: '2026-12',
  grupo: 'Mercado',
  total: 780,
  parcelas: [{ descricao: 'Geladeira', grupo: 'Mercado', valor: 250, atual: 4, total: 10 }],
  totalParcelas: 250,
  comprasFeitas: [{ id: 'a', descricao: 'Feira', nota: null, sub: null, valor: 130, dia: '2026-11-14', origem: 'cartao', parcela: null }],
  totalComprasFeitas: 130,
  mediaConta: 300,
  mediaCartao: 100,
  mesesNaMedia: ['2026-09', '2026-10'],
}

describe('PainelCategoriaPrevista', () => {
  it('mostra as três origens do valor: parcelas, já comprado e média', () => {
    render(<PainelCategoriaPrevista origem={origem} mesAtual="2026-11" />)
    expect(within(screen.getByRole('region', { name: 'Parcelas que chegam' })).getByText('Geladeira')).toBeTruthy()
    expect(screen.getByText(/parcela 4\/10/)).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Compras já feitas no cartão' })).getByText('Feira')).toBeTruthy()
    expect(screen.getByText(/14\/11/)).toBeTruthy()
    const media = within(screen.getByRole('region', { name: 'Estimativa pela média' }))
    expect(media.getByText('Deve sair da conta').nextElementSibling?.textContent).toMatch(/300,00/)
    expect(media.getByText('Deve entrar na fatura').nextElementSibling?.textContent).toMatch(/100,00/)
  })

  it('esconde as seções vazias e avisa quando não há nada previsto', () => {
    render(<PainelCategoriaPrevista origem={{ ...origem, total: 0, parcelas: [], totalParcelas: 0, comprasFeitas: [], totalComprasFeitas: 0, mediaConta: 0, mediaCartao: 0 }} mesAtual="2026-11" />)
    expect(screen.getByText(/Nada previsto nesta categoria para dezembro/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Parcelas que chegam' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Estimativa pela média' })).toBeNull()
  })

  it('tem a troca de mês e não tem a seta de voltar ao lado do menu', () => {
    render(<PainelCategoriaPrevista origem={origem} mesAtual="2026-11" />)
    expect(screen.getByRole('link', { name: 'Mês anterior' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Voltar/ })).toBeNull()
  })
})

describe('Parcelas que chegam: resumo com link', () => {
  const parc = (n: number) => Array.from({ length: n }, (_, i) => ({ descricao: `ITEM ${i + 1}`, grupo: 'Casa e contas', valor: (i + 1) * 10, atual: 1, total: 3 }))
  it('com mais de 3, mostra as 3 maiores e leva à lista inteira no cartão do mês', () => {
    render(<ListaParcelas parcelas={parc(5)} total={150} mes="2026-12" limite={3} verTodas="/contas/cartao?mes=2026-12" />)
    const card = within(screen.getByRole('region', { name: 'Parcelas do mês' }))
    expect(card.getAllByRole('listitem')).toHaveLength(3)
    expect(card.getByText('ITEM 5')).toBeTruthy()
    expect(card.queryByText('ITEM 1')).toBeNull()
    expect(card.getByRole('link', { name: 'Ver todas as 5 parcelas' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-12')
  })
  it('com 3 ou menos, ou sem limite, mostra tudo e sem link', () => {
    const { unmount } = render(<ListaParcelas parcelas={parc(3)} total={60} mes="2026-12" limite={3} verTodas="/x" />)
    expect(screen.queryByRole('link')).toBeNull()
    unmount()
    render(<ListaParcelas parcelas={parc(5)} total={150} mes="2026-12" />)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(screen.queryByRole('link')).toBeNull()
  })
})
