import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn() }))

import { DividirLancamento } from './DividirLancamento'
import { abrirOcultacaoAcao } from '@/app/contas/acoes'
import type { AcoesDivisao } from '@/hooks/useDivisao'

const GRUPOS_RENDA = ['Salário', '13º salário', 'Férias']
const GRUPOS = ['Mercado', 'Compras']

function acoesFalsas(dados: Partial<Awaited<ReturnType<AcoesDivisao['ler']>> extends infer R ? (R extends { ok: true; dados: infer D } ? D : never) : never> = {}) {
  const dividir = vi.fn(async () => ({ ok: true as const }))
  const desfazer = vi.fn(async () => ({ ok: true as const }))
  const ler = vi.fn(async () => ({ ok: true as const, dados: { total: 4775.45, natureza: 'renda' as const, partes: null, parcelada: false, daCompra: false, ...dados } }))
  return { acoes: { ler, dividir, desfazer } as AcoesDivisao, dividir, desfazer, ler }
}

const montar = (a: AcoesDivisao) => render(<DividirLancamento transacao={{ id: 'abc', descricao: 'Transferência Célio' }} grupos={GRUPOS} gruposRenda={GRUPOS_RENDA} rotulo="Dividir" acoes={a} />)

describe('DividirLancamento', () => {
  it('salário + 13º: o resto aparece na última parte e a divisão é enviada com os valores certos', async () => {
    const { acoes, dividir } = acoesFalsas()
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    expect(await screen.findByText(/A última parte completa o que faltar/)).toBeTruthy()

    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 1'), 'Salário')
    await userEvent.type(screen.getByLabelText('Valor da parte 1'), '3.000,00')
    expect(screen.getByLabelText('Valor da parte 2').textContent).toMatch(/1\.775,45/)

    const salvar = screen.getByRole('button', { name: 'Salvar divisão' }) as HTMLButtonElement
    expect(salvar.disabled).toBe(true) // falta a categoria da parte 2
    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 2'), '13º salário')
    expect(salvar.disabled).toBe(false)
    await userEvent.click(salvar)

    expect(dividir).toHaveBeenCalledWith({
      transacaoId: 'abc',
      partes: [
        { grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 },
        { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 },
      ],
      todasParcelas: false,
    })
    expect(refresh).toHaveBeenCalled()
  })

  it('usa só as categorias de gasto para um gasto e deixa adicionar e remover partes', async () => {
    const { acoes } = acoesFalsas({ total: 200, natureza: 'gasto' })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    const select = await screen.findByLabelText('Categoria da parte 1')
    expect(within(select).queryByText('Salário')).toBeNull()
    expect(within(select).getByText('Mercado')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar parte' }))
    expect(screen.getByLabelText('Categoria da parte 3')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Remover a parte 2' }))
    expect(screen.queryByLabelText('Categoria da parte 3')).toBeNull()
  })

  it('mostra a mensagem quando as partes passam do total e não deixa salvar', async () => {
    const { acoes, dividir } = acoesFalsas({ total: 100, natureza: 'gasto' })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    await userEvent.selectOptions(await screen.findByLabelText('Categoria da parte 1'), 'Mercado')
    await userEvent.type(screen.getByLabelText('Valor da parte 1'), '150')
    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 2'), 'Compras')
    expect((screen.getByRole('button', { name: 'Salvar divisão' }) as HTMLButtonElement).disabled).toBe(true)
    expect(dividir).not.toHaveBeenCalled()
  })

  it('já dividido: abre com as partes e oferece desfazer', async () => {
    const { acoes, desfazer } = acoesFalsas({ partes: [{ grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 }, { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 }] })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    expect((await screen.findByLabelText('Categoria da parte 1') as HTMLSelectElement).value).toBe('Salário')
    expect((screen.getByLabelText('Valor da parte 1') as HTMLInputElement).value).toBe('3.000,00')
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer divisão' }))
    expect(desfazer).toHaveBeenCalledWith({ transacaoId: 'abc' })
  })

  it('compra parcelada: vem marcada para todas as parcelas e envia isso', async () => {
    const { acoes, dividir } = acoesFalsas({ total: 90, natureza: 'gasto', parcelada: true })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    expect(((await screen.findByLabelText(/Valer para todas as parcelas/)) as HTMLInputElement).checked).toBe(true)
    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 1'), 'Mercado')
    await userEvent.type(screen.getByLabelText('Valor da parte 1'), '40')
    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 2'), 'Compras')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar divisão' }))
    expect(dividir).toHaveBeenCalledWith(expect.objectContaining({ todasParcelas: true }))
  })

  it('mostra o erro do servidor e mantém a folha aberta', async () => {
    const { acoes } = acoesFalsas()
    acoes.dividir = async () => ({ ok: false, erro: 'Sem acesso.' })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    await userEvent.selectOptions(await screen.findByLabelText('Categoria da parte 1'), 'Salário')
    await userEvent.type(screen.getByLabelText('Valor da parte 1'), '1000')
    await userEvent.selectOptions(screen.getByLabelText('Categoria da parte 2'), '13º salário')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar divisão' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Sem acesso.')
  })

  it('lançamento que não se divide mostra o aviso', async () => {
    const { acoes } = acoesFalsas({ natureza: null })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    expect(await screen.findByText(/não se divide/)).toBeTruthy()
  })

  it('oferece "Ocultar por um tempo" na Família e abre a folha de ocultar (compra dividida pode ser ocultada)', async () => {
    document.cookie = 'lev_espaco=; path=/; max-age=0'
    vi.mocked(abrirOcultacaoAcao).mockResolvedValueOnce({ ok: true, dados: { hoje: '2026-12-03', membros: [{ id: 'u-gi', nome: 'Giselle' }], parcelas: null, atual: null } })
    const { acoes } = acoesFalsas()
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ocultar por um tempo' }))
    expect(abrirOcultacaoAcao).toHaveBeenCalledWith({ transacaoId: 'abc' })
    expect(await screen.findByLabelText('Giselle')).toBeTruthy()
    expect(screen.queryByText('Dividir em categorias')).toBeNull()
  })

  it('em "Meu" não oferece "Ocultar por um tempo"', async () => {
    document.cookie = 'lev_espaco=meu; path=/'
    try {
      const { acoes } = acoesFalsas()
      montar(acoes)
      await userEvent.click(screen.getByRole('button', { name: /Dividir/ }))
      await screen.findByText(/A última parte completa o que faltar/)
      expect(screen.queryByRole('button', { name: 'Ocultar por um tempo' })).toBeNull()
    } finally {
      document.cookie = 'lev_espaco=; path=/; max-age=0'
    }
  })
})
