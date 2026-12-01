import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MarcarProjeto } from './MarcarProjeto'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ marcarGastoProjetoAcao: vi.fn(), desmarcarGastoProjetoAcao: vi.fn() }))

const ok = { ok: true as const }
const acoes = () => ({ marcar: vi.fn().mockResolvedValue(ok), desmarcar: vi.fn().mockResolvedValue(ok) })
const opcoes = [
  { id: 'p1', nome: 'Reforma', itens: [{ id: 'i1', nome: 'Piso' }, { id: 'i2', nome: 'Tinta' }] },
  { id: 'p2', nome: 'Viagem', itens: [{ id: 'i3', nome: 'Hotel' }] },
]
const linha = { id: 't1', descricao: 'Loja Piso 2/5', projeto: null, parcelada: false }

describe('MarcarProjeto', () => {
  it('marca a compra no projeto e no item escolhidos e fecha', async () => {
    const a = acoes()
    render(<MarcarProjeto linha={linha} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um projeto\?/ }))
    fireEvent.change(screen.getByLabelText('Item do orçamento (opcional)'), { target: { value: 'i2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como do projeto' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(a.marcar).toHaveBeenCalledWith({ transacaoId: 't1', projetoId: 'p1', itemId: 'i2', todasParcelas: false })
  })
  it('trocar de projeto zera o item e só lista os itens do projeto escolhido', () => {
    render(<MarcarProjeto linha={linha} opcoes={opcoes} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um projeto\?/ }))
    fireEvent.change(screen.getByLabelText('Item do orçamento (opcional)'), { target: { value: 'i1' } })
    fireEvent.change(screen.getByLabelText('Projeto'), { target: { value: 'p2' } })
    expect((screen.getByLabelText('Item do orçamento (opcional)') as HTMLSelectElement).value).toBe('')
    expect(screen.queryByRole('option', { name: 'Piso' })).toBeNull()
    expect(screen.getByRole('option', { name: 'Hotel' })).toBeTruthy()
  })
  it('compra parcelada: a caixa "todas as parcelas" vem marcada e vai na ação', async () => {
    const a = acoes()
    render(<MarcarProjeto linha={{ ...linha, parcelada: true }} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um projeto\?/ }))
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como do projeto' }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith(expect.objectContaining({ todasParcelas: true })))
  })
  it('compra à vista não mostra a opção de parcelas', () => {
    render(<MarcarProjeto linha={linha} opcoes={opcoes} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um projeto\?/ }))
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
  it('já marcada: mostra o projeto no botão e permite tirar', async () => {
    const a = acoes()
    render(<MarcarProjeto linha={{ ...linha, projeto: { projetoId: 'p1', itemId: 'i1' } }} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Projeto: Reforma/ }))
    expect((screen.getByLabelText('Item do orçamento (opcional)') as HTMLSelectElement).value).toBe('i1')
    fireEvent.click(screen.getByRole('button', { name: 'Tirar do projeto' }))
    await waitFor(() => expect(a.desmarcar).toHaveBeenCalledWith({ transacaoId: 't1' }))
  })
  it('sem nenhum projeto em andamento e sem marca, não aparece nada', () => {
    const { container } = render(<MarcarProjeto linha={linha} opcoes={[]} acoes={acoes()} />)
    expect(container.textContent).toBe('')
  })
  it('mostra o erro e mantém a janela aberta', async () => {
    const a = { marcar: vi.fn().mockResolvedValue({ ok: false, erro: 'Falhou' }), desmarcar: vi.fn() }
    render(<MarcarProjeto linha={linha} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um projeto\?/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como do projeto' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Falhou'))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
