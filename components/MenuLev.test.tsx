import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MenuLev } from './MenuLev'

const abrir = () => fireEvent.click(screen.getByRole('button', { name: 'Menu' }))

describe('MenuLev (☰)', () => {
  it('fechado por padrão: só o botão', () => {
    render(<MenuLev />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('abre com Início, Contas, Projetos e Configurações, o tema e o Sair', () => {
    render(<MenuLev />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(menu.getByRole('link', { name: 'Início' }).getAttribute('href')).toBe('/')
    expect(menu.getByRole('link', { name: 'Contas' }).getAttribute('href')).toBe('/contas')
    expect(menu.getByRole('link', { name: 'Projetos' }).getAttribute('href')).toBe('/projetos')
    expect(menu.getByRole('link', { name: 'Configurações' }).getAttribute('href')).toBe('/contas/configuracoes')
    expect(menu.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('o tema é uma linha com o valor de agora à direita; tocar abre as três escolhas', () => {
    render(<MenuLev />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    const linha = menu.getByRole('button', { name: /^Tema/ })
    expect(within(linha).getByText('Automático')).toBeTruthy()
    expect(menu.queryByRole('radiogroup', { name: 'Tema' })).toBeNull()
    fireEvent.click(linha)
    expect(menu.getByRole('radiogroup', { name: 'Tema' })).toBeTruthy()
    expect(linha.getAttribute('aria-expanded')).toBe('true')
  })

  it('o menu usa cards com rótulo (Ajustes, Aparência) e o Sair fica à parte', () => {
    render(<MenuLev />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(menu.getByRole('region', { name: 'Ajustes' })).toBeTruthy()
    expect(menu.getByRole('region', { name: 'Aparência' })).toBeTruthy()
    expect(within(menu.getByRole('region', { name: 'Ajustes' })).queryByRole('button', { name: 'Sair' })).toBeNull()
  })

  it('fecha com Fechar, com Esc e ao escolher uma linha; tocar dentro da folha não fecha', () => {
    render(<MenuLev />)
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    abrir()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    abrir()
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Contas' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('com um aparelho só, o aviso aparece na linha "Cadastrar outro aparelho" (sem repetir o link)', async () => {
    render(<MenuLev contarAparelhos={async () => 1} />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    await menu.findByText(/Cadastre um segundo aparelho para não ficar sem acesso se perder o celular\./)
    // O aviso mora na própria linha "Cadastrar outro aparelho", com o ponto de atenção; não há um segundo link.
    const linha = menu.getByRole('link', { name: /^Cadastrar outro aparelho/ })
    expect(linha.getAttribute('href')).toBe('/seguranca/configurar')
    expect(within(linha).getByText(/Cadastre um segundo aparelho/)).toBeTruthy()
    expect(within(linha).getByText('Pede atenção')).toBeTruthy()
    expect(menu.getAllByRole('link').filter((l) => l.getAttribute('href') === '/seguranca/configurar')).toHaveLength(1)
    expect(menu.queryByRole('link', { name: 'Cadastrar agora' })).toBeNull()
  })

  it('com dois aparelhos, ou sem conseguir saber, não mostra o aviso', async () => {
    const dois = vi.fn(async () => 2)
    const { unmount } = render(<MenuLev contarAparelhos={dois} />)
    abrir()
    await waitFor(() => expect(dois).toHaveBeenCalled())
    expect(screen.queryByText(/Cadastre um segundo aparelho/)).toBeNull()
    // A linha continua no menu, só que sem o aviso e sem o ponto.
    const linha = screen.getByRole('link', { name: /^Cadastrar outro aparelho/ })
    expect(within(linha).queryByText('Pede atenção')).toBeNull()
    unmount()

    const incerto = vi.fn(async () => null)
    render(<MenuLev contarAparelhos={incerto} />)
    abrir()
    await waitFor(() => expect(incerto).toHaveBeenCalled())
    expect(screen.queryByText(/Cadastre um segundo aparelho/)).toBeNull()
  })

  it('só confere os aparelhos quando o menu abre', () => {
    const contar = vi.fn(async () => 1)
    render(<MenuLev contarAparelhos={contar} />)
    expect(contar).not.toHaveBeenCalled()
  })

  it('com pedido do Muse esperando, aparece a linha "Pedidos para confirmar" com o número e o ponto', async () => {
    render(<MenuLev contarPedidos={async () => 2} />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    const linha = await menu.findByRole('link', { name: /^Pedidos para confirmar/ })
    expect(linha.getAttribute('href')).toBe('/pedidos-do-muse')
    expect(within(linha).getByText('2')).toBeTruthy()
    expect(within(linha).getByText('Pede atenção')).toBeTruthy()
  })

  it('sem pedido, ou sem conseguir saber, a linha "Pedidos para confirmar" não aparece', async () => {
    const zero = vi.fn(async () => 0)
    const { unmount } = render(<MenuLev contarPedidos={zero} />)
    abrir()
    await waitFor(() => expect(zero).toHaveBeenCalled())
    expect(screen.queryByRole('link', { name: /Pedidos para confirmar/ })).toBeNull()
    unmount()

    const incerto = vi.fn(async () => null)
    render(<MenuLev contarPedidos={incerto} />)
    abrir()
    await waitFor(() => expect(incerto).toHaveBeenCalled())
    expect(screen.queryByRole('link', { name: /Pedidos para confirmar/ })).toBeNull()
  })

  it('só confere os pedidos do Muse quando o menu abre', () => {
    const contar = vi.fn(async () => 1)
    render(<MenuLev contarPedidos={contar} />)
    expect(contar).not.toHaveBeenCalled()
  })

  it('"Gerir a família" aparece logo depois do Quadro só para quem pode gerir', async () => {
    render(<MenuLev conferirGestao={async () => true} />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    const link = await menu.findByRole('link', { name: /^Gerir a família/ })
    expect(link.getAttribute('href')).toBe('/familia')
    const nomes = menu.getAllByRole('link').map((l) => l.textContent ?? '')
    const q = nomes.findIndex((n) => n.startsWith('Quadro da família'))
    expect(nomes[q + 1]).toMatch(/^Gerir a família/)
  })
  it('sem permissão ou sem resposta, o menu não mostra "Gerir a família"', async () => {
    const { unmount } = render(<MenuLev conferirGestao={async () => false} />)
    abrir()
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy())
    expect(screen.queryByRole('link', { name: /^Gerir a família/ })).toBeNull()
    unmount()
    render(<MenuLev conferirGestao={async () => null} />)
    abrir()
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy())
    expect(screen.queryByRole('link', { name: /^Gerir a família/ })).toBeNull()
  })
})
