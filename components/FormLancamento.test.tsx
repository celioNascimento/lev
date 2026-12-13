import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormLancamento } from './FormLancamento'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ criarLancamentoAcao: vi.fn(), atualizarLancamentoAcao: vi.fn(), buscarParecidosAcao: vi.fn() }))

const contas = [{ id: 'c1', nome: 'Dinheiro' }, { id: 'c2', nome: 'Nubank (cartão)' }]
const grupos = ['Alimentação', 'Presente', 'Outros']

describe('FormLancamento', () => {
  it('envia os campos digitados e limpa o formulário mantendo conta, tipo e data', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '12,50' } })
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Padaria' } })
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Alimentação' } })
    fireEvent.change(screen.getByLabelText(/Observação/), { target: { value: 'pão' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Salvo/))
    expect(criar).toHaveBeenCalledWith({ contaId: 'c1', tipo: 'gasto', valor: '12,50', data: '2026-11-28', descricao: 'Padaria', grupo: 'Alimentação', nota: 'pão' })
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('')
    expect(refresh).toHaveBeenCalled()
  })
  it('permite escolher entrada e outra conta', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.click(screen.getByLabelText('Entrada'))
    fireEvent.change(screen.getByLabelText('Conta'), { target: { value: 'c2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ contaId: 'c2', tipo: 'entrada' })))
  })
  it('mostra o erro e mantém o que foi digitado', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: false, erro: 'Informe um valor maior que zero.' })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Padaria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/maior que zero/)
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('Padaria')
  })
  it('editando: usa a ação de atualizar, trava a conta e avisa ao salvar', async () => {
    const atualizar = vi.fn().mockResolvedValue({ ok: true })
    const aoSalvar = vi.fn()
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" aoSalvar={aoSalvar} acoes={{ criar: vi.fn(), atualizar }} editando={{ id: 'l1', contaId: 'c1', tipo: 'gasto', valor: '12,50', data: '2026-11-27', descricao: 'Padaria', grupo: 'Alimentação', nota: '' }} />)
    expect((screen.getByLabelText('Conta') as HTMLSelectElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '15,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(aoSalvar).toHaveBeenCalled())
    expect(atualizar).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1', valor: '15,00' }))
  })
  it('sem contas explica o que fazer', () => {
    render(<FormLancamento contas={[]} grupos={grupos} hoje="2026-11-28" />)
    expect(screen.getByText(/Crie uma conta/)).toBeTruthy()
  })

  describe('aviso de gasto que o banco já trouxe', () => {
    const achado = { id: 'b1', descricao: 'PADARIA CENTRAL', dia: '2026-11-27', valor: 12.5, contaId: 'cb', mesmaConta: false, dias: 1, compartilhado: false, conflitos: [] }
    function montar(parecidos: () => Promise<unknown[]>) {
      const criar = vi.fn().mockResolvedValue({ ok: true })
      render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn(), parecidos: parecidos as never }} />)
      fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '12,50' } })
      fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Padaria' } })
      fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
      return criar
    }

    it('com parecido: pergunta antes e não cria nada', async () => {
      const criar = montar(async () => [achado])
      expect(await screen.findByText(/O banco já trouxe este gasto/)).toBeTruthy()
      expect(screen.getByText(/PADARIA CENTRAL · 27\/11/)).toBeTruthy()
      expect(criar).not.toHaveBeenCalled()
      expect(screen.queryByRole('button', { name: 'Lançar' })).toBeNull()
    })

    it('"É esse: não lançar": não cria, limpa o formulário e leva ao extrato', async () => {
      const criar = montar(async () => [achado])
      fireEvent.click(await screen.findByRole('button', { name: 'É esse: não lançar' }))
      expect(criar).not.toHaveBeenCalled()
      expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('')
      expect(screen.getByRole('link', { name: 'Ver no extrato' }).getAttribute('href')).toBe('/contas/extrato?conta=cb&mes=2026-11')
    })

    it('"Não, é outro: lançar": cria com o que foi digitado', async () => {
      const criar = montar(async () => [achado])
      fireEvent.click(await screen.findByRole('button', { name: 'Não, é outro: lançar' }))
      await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ valor: '12,50', descricao: 'Padaria' })))
    })

    it('"Voltar" fecha o aviso e mantém o que foi digitado, sem criar', async () => {
      const criar = montar(async () => [achado])
      fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
      expect(criar).not.toHaveBeenCalled()
      expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('Padaria')
      expect(screen.getByRole('button', { name: 'Lançar' })).toBeTruthy()
    })

    it('sem parecido ou com falha na busca: lança direto', async () => {
      const criar1 = montar(async () => [])
      await waitFor(() => expect(criar1).toHaveBeenCalled())
    })

    it('a busca falhar nunca impede de lançar', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const criar = montar(async () => { throw new Error('rede') })
      await waitFor(() => expect(criar).toHaveBeenCalled())
      spy.mockRestore()
    })
  })
})
