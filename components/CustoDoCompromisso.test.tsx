import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustoDoCompromisso } from './CustoDoCompromisso'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ salvarCustoAcao: vi.fn() }))

const CATEGORIAS = ['Lazer', 'Saúde']

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('CustoDoCompromisso', () => {
  it('sem custo, oferece informar', () => {
    render(<CustoDoCompromisso compromissoId="c1" mes="2026-12" categorias={CATEGORIAS} acao={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Informar custo previsto' })).toBeTruthy()
  })

  it('com custo, mostra valor, categoria e quanto sobra do orçamento', () => {
    render(
      <CustoDoCompromisso
        compromissoId="c1" mes="2026-12" categorias={CATEGORIAS} acao={vi.fn()}
        custo={{ compromissoId: 'c1', valor: 100, categoria: 'Lazer' }}
        impacto={{ vezes: 1, total: 100, teto: 500, restanteAposValor: 120, cabe: true }}
      />,
    )
    expect(screen.getByText(/Custo previsto: R\$\s?100,00/)).toBeTruthy()
    expect(screen.getByText(/sobram R\$\s?120,00 do orçamento de Lazer em dezembro/)).toBeTruthy()
  })

  it('guarda o custo digitado e fecha o formulário', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<CustoDoCompromisso compromissoId="c1" mes="2026-12" categorias={CATEGORIAS} acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Informar custo previsto' }))
    fireEvent.change(screen.getByLabelText('Custo previsto (R$)'), { target: { value: '80,50' } })
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Lazer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar custo' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ compromissoId: 'c1', valor: '80,50', categoria: 'Lazer' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar custo' })).toBeNull())
    expect(refresh).toHaveBeenCalled()
  })

  it('mostra o erro do servidor e mantém o formulário aberto', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Escolha uma categoria da lista.' }))
    render(<CustoDoCompromisso compromissoId="c1" mes="2026-12" categorias={CATEGORIAS} acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Informar custo previsto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar custo' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Escolha uma categoria da lista.')
    expect(screen.getByRole('button', { name: 'Salvar custo' })).toBeTruthy()
  })

  it('"Tirar o custo" manda os dois campos vazios', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<CustoDoCompromisso compromissoId="c1" mes="2026-12" categorias={CATEGORIAS} acao={acao} custo={{ compromissoId: 'c1', valor: 100, categoria: 'Lazer' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar custo' }))
    expect((screen.getByLabelText('Custo previsto (R$)') as HTMLInputElement).value).toBe('100')
    fireEvent.click(screen.getByRole('button', { name: 'Tirar o custo' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ compromissoId: 'c1', valor: '', categoria: '' }))
  })
})
