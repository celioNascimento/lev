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

  it('com um aparelho só, termina com o aviso e o link para cadastrar o segundo', async () => {
    render(<MenuLev contarAparelhos={async () => 1} />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    const aviso = await menu.findByText(/Cadastre um segundo aparelho para não ficar sem acesso se perder o celular\./)
    expect(menu.getByRole('link', { name: 'Cadastrar agora' }).getAttribute('href')).toBe('/seguranca/configurar')
    // Vem depois do Sair: é a última coisa do menu.
    const sair = menu.getByRole('button', { name: 'Sair' })
    expect(sair.compareDocumentPosition(aviso) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('com dois aparelhos, ou sem conseguir saber, não mostra o aviso', async () => {
    const dois = vi.fn(async () => 2)
    const { unmount } = render(<MenuLev contarAparelhos={dois} />)
    abrir()
    await waitFor(() => expect(dois).toHaveBeenCalled())
    expect(screen.queryByText(/Cadastre um segundo aparelho/)).toBeNull()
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
})
