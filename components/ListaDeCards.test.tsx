import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CartaoDaLista, LinhaBotao, ListaDeCards } from './ListaDeCards'
import type { SecaoLista } from '@/lib/lista-padrao'

const secoes: SecaoLista[] = [
  {
    titulo: 'Ajustes',
    itens: [
      { rotulo: 'Cartão', descricao: 'Os dias da fatura.', href: '/a', icone: 'cartao' },
      { rotulo: 'Conferir', href: '/b', icone: 'conferir', valor: '3', tom: 'atencao', ponto: true },
      { rotulo: 'Fatura', descricao: 'Total do mês.', href: '/c', icone: 'cartao', valor: 'R$ 3.402,86' },
      { rotulo: 'Em breve', href: null, icone: 'lista', nota: 'Em breve' },
    ],
  },
  { titulo: 'Vazio', itens: [] },
]

describe('ListaDeCards', () => {
  it('um card por seção, com o rótulo; seção sem linhas não aparece', () => {
    render(<ListaDeCards secoes={secoes} />)
    expect(screen.getByRole('region', { name: 'Ajustes' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Vazio' })).toBeNull()
  })

  it('cada linha mostra título, descrição e leva ao caminho', () => {
    render(<ListaDeCards secoes={secoes} />)
    const linha = screen.getByRole('link', { name: /^Cartão/ })
    expect(linha.getAttribute('href')).toBe('/a')
    expect(within(linha).getByText('Os dias da fatura.')).toBeTruthy()
  })

  it('mostra o valor e o ponto de aviso à direita, só quando há', () => {
    render(<ListaDeCards secoes={secoes} />)
    const conferir = screen.getByRole('link', { name: /^Conferir/ })
    expect(within(conferir).getByText('3').className).toContain('text-amber-800')
    expect(within(conferir).getByText('Pede atenção')).toBeTruthy()
    expect(within(screen.getByRole('link', { name: /^Fatura/ })).getByText('R$ 3.402,86')).toBeTruthy()
    expect(within(screen.getByRole('link', { name: /^Cartão/ })).queryByText('Pede atenção')).toBeNull()
  })

  it('linha sem caminho aparece apagada, sem link, com a nota', () => {
    render(<ListaDeCards secoes={secoes} />)
    expect(screen.queryByRole('link', { name: /Em breve/ })).toBeNull()
    const apagada = screen.getAllByText('Em breve').map((e) => e.closest('[aria-disabled="true"]')).find(Boolean)
    expect(apagada).toBeTruthy()
  })

  it('aoEscolher roda ao tocar numa linha (os menus fecham a folha aqui)', () => {
    const aoEscolher = vi.fn()
    render(<ListaDeCards secoes={secoes} aoEscolher={aoEscolher} />)
    fireEvent.click(screen.getByRole('link', { name: /^Cartão/ }))
    expect(aoEscolher).toHaveBeenCalledTimes(1)
  })

  it('na folha, o rótulo é um título menor e o card não leva moldura própria', () => {
    render(<ListaDeCards secoes={secoes} variante="folha" />)
    expect(screen.getByRole('heading', { level: 3, name: 'Ajustes' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Ajustes' }).className).not.toContain('ring-1')
  })
})

describe('LinhaBotao', () => {
  it('tem a cara das outras linhas e faz algo ao tocar', () => {
    const aoTocar = vi.fn()
    render(
      <CartaoDaLista titulo={null}>
        <LinhaBotao item={{ rotulo: 'Sair', icone: 'sair', href: null }} aoTocar={aoTocar} perigo />
      </CartaoDaLista>,
    )
    const botao = screen.getByRole('button', { name: 'Sair' })
    expect(botao.innerHTML).toContain('text-lev-vermelho')
    fireEvent.click(botao)
    expect(aoTocar).toHaveBeenCalledTimes(1)
  })
})

describe('ListaDeCards: aviso em palavras', () => {
  it('mostra a etiqueta logo abaixo da descrição, só quando há', () => {
    render(<ListaDeCards secoes={[{ titulo: 'Veículos', itens: [{ rotulo: 'Argo', descricao: 'Carro', href: '/v', icone: 'veiculo', aviso: '2 pedem atenção' }, { rotulo: 'Moto', href: '/m', icone: 'veiculo' }] }]} />)
    expect(within(screen.getByRole('link', { name: /^Argo/ })).getByText('2 pedem atenção')).toBeTruthy()
    expect(within(screen.getByRole('link', { name: /^Moto/ })).queryByText(/atenção/)).toBeNull()
  })
})
