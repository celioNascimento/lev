import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/familia/acoes', () => ({ salvarDataDoFilhoAcao: vi.fn(), salvarCasamentoAcao: vi.fn(), podeGerirFamiliaAcao: vi.fn(async () => false) }))
vi.mock('@/app/contas/acoes', () => ({ salvarMinhaDataAcao: vi.fn(), salvarMeuNomeAcao: vi.fn() }))

import { FormBase } from './FormDataDaFamilia'
import { PainelMeuNome } from './PainelMeuNome'

describe('FormDataDaFamilia', () => {
  it('só liga o Salvar com dia e mês, e manda o texto limpo', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormBase id="t" dataAtual={null} acao={acao} />)
    const salvar = screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement
    expect(salvar.disabled).toBe(true)
    await u.type(screen.getByLabelText('Dia'), '12')
    expect(salvar.disabled).toBe(true)
    await u.selectOptions(screen.getByLabelText('Mês'), '3')
    await u.type(screen.getByLabelText('Ano (opcional)'), '2018')
    await u.click(salvar)
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ dia: '12', mes: '3', ano: '2018' }))
    expect(await screen.findByText('Data salva.')).toBeTruthy()
  })

  it('aceita só dia e mês (ano é opcional)', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormBase id="t" dataAtual={null} acao={acao} />)
    await u.type(screen.getByLabelText('Dia'), '5')
    await u.selectOptions(screen.getByLabelText('Mês'), '11')
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ dia: '5', mes: '11', ano: '' }))
  })

  it('mostra o erro da ação', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Esse dia não existe nesse mês.' }))
    render(<FormBase id="t" dataAtual={null} acao={acao} />)
    await u.type(screen.getByLabelText('Dia'), '31')
    await u.selectOptions(screen.getByLabelText('Mês'), '2')
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Esse dia não existe')
  })

  it('com data guardada, mostra os valores e deixa tirar a data', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormBase id="t" dataAtual={{ dia: 12, mes: 3, ano: null }} acao={acao} />)
    expect((screen.getByLabelText('Dia') as HTMLInputElement).value).toBe('12')
    expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true)
    await u.click(screen.getByRole('button', { name: 'Tirar a data' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith(null))
    expect((screen.getByLabelText('Dia') as HTMLInputElement).value).toBe('')
  })
})

describe('PainelMeuNome (Meu perfil)', () => {
  it('mostra o aniversário só quando permitido', () => {
    const { rerender } = render(<PainelMeuNome nome="Célio" podeData />)
    expect(screen.getByText('Meu aniversário')).toBeTruthy()
    rerender(<PainelMeuNome nome="Célio" podeData={false} />)
    expect(screen.queryByText('Meu aniversário')).toBeNull()
  })

  it('pede o nome antes do aniversário', () => {
    render(<PainelMeuNome nome={null} podeData />)
    expect(screen.getByText(/Escolha o seu nome acima/)).toBeTruthy()
  })
})
