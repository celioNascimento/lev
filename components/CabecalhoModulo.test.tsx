import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CabecalhoModulo } from './CabecalhoModulo'

// O chip de verdade é um componente de servidor assíncrono; aqui entra um botão no encaixe, só para ver onde ele aparece.
const chipDeTeste = <button type="button">Chip do espaço</button>

describe('CabecalhoModulo: troca de mês', () => {
  it('em outro mês, o atalho "Hoje" volta ao mês atual e mantém o resto da consulta', () => {
    render(<CabecalhoModulo rotulo="Cartão" mes={{ atual: '2026-10', hoje: '2026-11', rota: '/contas/cartao', consulta: 'grupo=Mercado' }} />)
    expect(screen.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11&grupo=Mercado')
  })

  it('também aparece num mês futuro', () => {
    render(<CabecalhoModulo rotulo="Mês" mes={{ atual: '2027-02', hoje: '2026-11', rota: '/contas' }} />)
    expect(screen.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas?mes=2026-11')
  })

  it('no mês atual não há atalho "Hoje", e as setas continuam', () => {
    render(<CabecalhoModulo rotulo="Mês" mes={{ atual: '2026-11', hoje: '2026-11', rota: '/contas' }} />)
    expect(screen.queryByRole('link', { name: 'Hoje' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas?mes=2026-10')
  })

  it('o mês fica no centro da barra e o título da tela vira só texto para leitor de tela', () => {
    render(<CabecalhoModulo rotulo="Cartão" mes={{ atual: '2026-12', hoje: '2026-12', rota: '/contas/cartao' }} />)
    const titulo = screen.getByRole('heading', { level: 1 })
    expect(titulo.textContent).toContain('Dezembro')
    expect(within(titulo).getByText(/Cartão/).className).toContain('sr-only')
  })
})

describe('CabecalhoModulo: mês abaixo da barra', () => {
  it('a barra mostra o título e o mês vai para a linha de baixo, com setas e o atalho "Hoje"', () => {
    render(<CabecalhoModulo rotulo="Detalhes do cartão" mesAbaixo mes={{ atual: '2026-10', hoje: '2026-11', rota: '/contas/cartao' }} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Detalhes do cartão' })).toBeTruthy()
    expect(screen.getByText('Outubro')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-09')
    expect(screen.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11')
  })
})

describe('CabecalhoModulo: barra limpa, sem a marca', () => {
  it('☰ à esquerda, título no centro e ⋮ à direita; sem logo, sem engrenagem e sem seta de voltar', () => {
    render(<CabecalhoModulo rotulo="Investimentos" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Investimentos' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Levia, início/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Voltar/ })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Configurações' })).toBeNull()
  })

  it('a barra não tem imagem nenhuma (nada de logo)', () => {
    render(<CabecalhoModulo rotulo="Investimentos" />)
    expect(screen.getByRole('banner').querySelector('img')).toBeNull()
  })

  it('com "voltar": a seta aparece ao lado do ☰ e leva à tela de origem', () => {
    render(<CabecalhoModulo rotulo="Extrato" voltar={{ href: '/contas?mes=2026-11', rotulo: 'Mês' }} />)
    expect(screen.getByRole('link', { name: 'Voltar para Mês' }).getAttribute('href')).toBe('/contas?mes=2026-11')
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
  })

  it('com "voltar" e com troca de mês, a seta de voltar não aparece (ficaria ao lado das setas do mês)', () => {
    render(<CabecalhoModulo rotulo="Extrato" voltar={{ href: '/contas', rotulo: 'Mês' }} mes={{ atual: '2026-11', hoje: '2026-11', rota: '/contas/extrato' }} />)
    expect(screen.queryByRole('link', { name: /^Voltar/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Mês anterior' })).toBeTruthy()
  })

  it('o ⋮ de Contas traz só a ação rápida (lançar à mão); em Projetos, que ainda não tem ações, ele nem aparece', () => {
    const { unmount } = render(<CabecalhoModulo rotulo="Investimentos" />)
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: 'Lançar gasto ou entrada à mão' }).getAttribute('href')).toBe('/contas/lancamento')
    expect(menu.queryByRole('link', { name: 'Categorias' })).toBeNull()
    unmount()
    render(<CabecalhoModulo rotulo="Projetos e planejamento" modulo="projetos" />)
    expect(screen.queryByRole('button', { name: 'Mais ações' })).toBeNull()
  })
})

describe('CabecalhoModulo: card dos números', () => {
  it('o número em destaque fica num card abaixo da barra, e a barra mostra o nome do módulo', () => {
    render(<CabecalhoModulo rotulo="Sobrou no mês" valor="R$ 1.000,00" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Contas' })).toBeTruthy()
    expect(screen.getByRole('banner').contains(screen.getByText('R$ 1.000,00'))).toBe(false)
    expect(screen.getByText('Sobrou no mês')).toBeTruthy()
  })

  it('o conteúdo extra (atalhos) entra no card, fora da barra', () => {
    render(
      <CabecalhoModulo rotulo="Detalhes do cartão" mes={{ atual: '2026-12', hoje: '2026-12', rota: '/contas/cartao' }}>
        <a href="#x">Atalho</a>
      </CabecalhoModulo>,
    )
    expect(screen.getByRole('banner').contains(screen.getByRole('link', { name: 'Atalho' }))).toBe(false)
  })

  it('sem número, gráfico nem conteúdo, não há card', () => {
    render(<CabecalhoModulo rotulo="Categorias" />)
    expect(screen.queryByRole('region')).toBeNull()
  })
})

describe('CabecalhoModulo: chip do espaço', () => {
  it('com o encaixe `espaco`, o chip aparece na barra, antes do ⋮', () => {
    render(<CabecalhoModulo rotulo="Investimentos" espaco={chipDeTeste} />)
    const chip = screen.getByRole('button', { name: 'Chip do espaço' })
    const mais = screen.getByRole('button', { name: 'Mais ações' })
    expect(chip.compareDocumentPosition(mais) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sem o encaixe `espaco`, não há chip (telas de configuração e de detalhe ficam como estavam)', () => {
    render(<CabecalhoModulo rotulo="Investimentos" />)
    expect(screen.queryByRole('button', { name: 'Chip do espaço' })).toBeNull()
  })

  it('o chip convive com a troca de mês, sem tirar as setas', () => {
    render(<CabecalhoModulo rotulo="Mês" espaco={chipDeTeste} mes={{ atual: '2026-12', hoje: '2026-12', rota: '/contas' }} />)
    expect(screen.getByRole('button', { name: 'Chip do espaço' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mês anterior' })).toBeTruthy()
  })
})
