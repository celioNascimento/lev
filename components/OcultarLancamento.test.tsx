import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn() }))

import { OcultarLancamento } from './OcultarLancamento'
import type { AcoesOcultar } from '@/hooks/useOcultarLancamento'
import type { DadosParaOcultar } from '@/services/ocultacoes'

const GI = { id: 'u-gi', nome: 'Giselle' }
const PE = { id: 'u-pe', nome: 'Pedro' }
const NOVO = { id: 'u-novo', nome: null }

function acoesFalsas(dados: Partial<DadosParaOcultar> = {}) {
  const abrir = vi.fn(async () => ({ ok: true as const, dados: { hoje: '2026-12-03', membros: [GI, PE], parcelas: null, atual: null, ...dados } }))
  const ocultar = vi.fn(async () => ({ ok: true as const }))
  const mostrar = vi.fn(async () => ({ ok: true as const }))
  return { acoes: { abrir, ocultar, mostrar } as AcoesOcultar, abrir, ocultar, mostrar }
}

const montar = (a: AcoesOcultar) => render(<OcultarLancamento transacao={{ id: 'abc', descricao: 'Loja do presente' }} rotulo="Esconder lançamento" acoes={a} />)
const abrirFolha = async () => userEvent.click(screen.getByRole('button', { name: /Esconder lançamento/ }))

describe('OcultarLancamento', () => {
  it('oculta de um membro até a data escolhida', async () => {
    const { acoes, ocultar } = acoesFalsas()
    montar(acoes)
    await abrirFolha()
    await userEvent.click(await screen.findByLabelText('Giselle'))
    const data = screen.getByLabelText(/Volta a aparecer em/) as HTMLInputElement
    expect(data.min).toBe('2026-12-04')
    expect(data.max).toBe('2027-12-03')
    await userEvent.type(data, '2026-12-20')
    expect(screen.getByText('domingo, às 00:00')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect(ocultar).toHaveBeenCalledWith({ transacaoId: 'abc', casaToda: false, usuarios: ['u-gi'], ate: '2026-12-20' })
    expect(refresh).toHaveBeenCalled()
  })

  it('varios membros podem ser marcados juntos; "Casa toda" limpa os membros e vice-versa', async () => {
    const { acoes, ocultar } = acoesFalsas()
    montar(acoes)
    await abrirFolha()
    const gi = await screen.findByLabelText('Giselle') as HTMLInputElement
    const pe = screen.getByLabelText('Pedro') as HTMLInputElement
    const casa = screen.getByLabelText('Casa toda') as HTMLInputElement
    await userEvent.click(gi)
    await userEvent.click(pe)
    expect([gi.checked, pe.checked, casa.checked]).toEqual([true, true, false])
    await userEvent.click(casa)
    expect([gi.checked, pe.checked, casa.checked]).toEqual([false, false, true])
    await userEvent.click(gi)
    expect([gi.checked, pe.checked, casa.checked]).toEqual([true, false, false])
    await userEvent.click(casa)
    await userEvent.click(screen.getByRole('button', { name: '1 semana' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect(ocultar).toHaveBeenCalledWith({ transacaoId: 'abc', casaToda: true, usuarios: [], ate: '2026-12-10' })
  })

  it('atalhos preenchem a data (1 mês, 3 meses)', async () => {
    const { acoes } = acoesFalsas()
    montar(acoes)
    await abrirFolha()
    await userEvent.click(await screen.findByRole('button', { name: '1 mês' }))
    expect((screen.getByLabelText(/Volta a aparecer em/) as HTMLInputElement).value).toBe('2027-01-03')
    await userEvent.click(screen.getByRole('button', { name: '3 meses' }))
    expect((screen.getByLabelText(/Volta a aparecer em/) as HTMLInputElement).value).toBe('2027-03-03')
  })

  it('sem escolher ninguém ou sem data: mostra o erro e não chama o servidor', async () => {
    const { acoes, ocultar } = acoesFalsas()
    montar(acoes)
    await abrirFolha()
    await userEvent.click(await screen.findByRole('button', { name: 'Ocultar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/de quem ocultar/)
    await userEvent.click(screen.getByLabelText('Casa toda'))
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Escolha a data/)
    expect(ocultar).not.toHaveBeenCalled()
  })

  it('compra parcelada mostra o aviso de que vale para todas as parcelas', async () => {
    const { acoes } = acoesFalsas({ parcelas: 10 })
    montar(acoes)
    await abrirFolha()
    expect(await screen.findByText(/vale para todas as 10 parcelas/)).toBeTruthy()
  })

  it('membro que ainda não pôs o nome aparece como "Sem nome ainda"', async () => {
    const { acoes } = acoesFalsas({ membros: [GI, NOVO] })
    montar(acoes)
    await abrirFolha()
    expect(await screen.findByLabelText('Sem nome ainda')).toBeTruthy()
  })

  it('erro de regra do banco aparece na folha e ela continua aberta', async () => {
    const { acoes, ocultar } = acoesFalsas()
    ocultar.mockResolvedValueOnce({ ok: false as const, erro: 'Este lançamento tem tag, projeto ou divisão em todas as parcelas. Tire isso antes de ocultar.' } as never)
    montar(acoes)
    await abrirFolha()
    await userEvent.click(await screen.findByLabelText('Casa toda'))
    await userEvent.click(screen.getByRole('button', { name: '1 semana' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Tire isso antes de ocultar/)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('já oculto: abre no resumo, Alterar reabre preenchido e Mostrar agora desfaz', async () => {
    const { acoes, ocultar, mostrar } = acoesFalsas({ atual: { ate: '2026-12-20', casaToda: false, usuarios: ['u-gi'] } })
    montar(acoes)
    await abrirFolha()
    expect(await screen.findByText('Oculta de Giselle até 20/12 (dom.)')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Alterar' }))
    expect((screen.getByLabelText('Giselle') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText(/Volta a aparecer em/) as HTMLInputElement).value).toBe('2026-12-20')
    await userEvent.click(screen.getByLabelText('Pedro'))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alteração' }))
    expect(ocultar).toHaveBeenCalledWith({ transacaoId: 'abc', casaToda: false, usuarios: ['u-gi', 'u-pe'], ate: '2026-12-20' })

    await abrirFolha()
    await userEvent.click(await screen.findByRole('button', { name: 'Mostrar agora' }))
    expect(mostrar).toHaveBeenCalledWith({ transacaoId: 'abc' })
  })

  it('Voltar, ao alterar, descarta a edição e volta ao resumo', async () => {
    const { acoes } = acoesFalsas({ atual: { ate: '2026-12-20', casaToda: true, usuarios: [] } })
    montar(acoes)
    await abrirFolha()
    await userEvent.click(await screen.findByRole('button', { name: 'Alterar' }))
    await userEvent.click(screen.getByLabelText('Casa toda'))
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByText('Oculta da casa toda até 20/12 (dom.)')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Alterar' }))
    expect((screen.getByLabelText('Casa toda') as HTMLInputElement).checked).toBe(true)
  })

  it('lançamento que não pode ser oculto (ex.: do Meu) mostra o motivo, sem formulário', async () => {
    const { acoes } = acoesFalsas()
    acoes.abrir = vi.fn(async () => ({ ok: false as const, erro: 'Só dá para ocultar lançamentos da Família.' }))
    montar(acoes)
    await abrirFolha()
    expect((await screen.findByRole('alert')).textContent).toMatch(/Só dá para ocultar lançamentos da Família/)
    expect(screen.queryByLabelText('Casa toda')).toBeNull()
  })

  it('casa sem outras pessoas: avisa e não mostra o formulário', async () => {
    const { acoes } = acoesFalsas({ membros: [] })
    montar(acoes)
    await abrirFolha()
    expect(await screen.findByText(/Ainda não há outras pessoas na casa/)).toBeTruthy()
    expect(screen.queryByLabelText('Casa toda')).toBeNull()
  })
})
