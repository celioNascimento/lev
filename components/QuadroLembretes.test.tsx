import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesLembretes } from '@/hooks/useLembretes'
import type { Membro } from '@/lib/quadro/agenda'
import type { Lembrete } from '@/lib/quadro/lembretes'
import { QuadroLembretes } from './QuadroLembretes'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ criarLembreteAcao: vi.fn(), editarLembreteAcao: vi.fn(), marcarLembreteAcao: vi.fn(), desfazerLembreteAcao: vi.fn(), apagarLembreteAcao: vi.fn() }))

const HOJE = '2026-12-04'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'bia', nome: 'Bia', papel: 'filho' },
  { userId: 'tab', nome: 'Sala', papel: 'quadro' },
]
const lem = (o: Partial<Lembrete> = {}): Lembrete => ({ id: 'l1', responsavelId: 'leo', criadoPor: 'ana', titulo: 'Levar o uniforme', dia: '2026-12-05', ancora: '2026-12-05', hora: '07:30', repete: 'nao', daFamilia: false, feitoEm: null, ...o })

function acoes(): AcoesLembretes {
  const ok = async () => ({ ok: true as const })
  return { criar: vi.fn(ok), editar: vi.fn(ok), marcar: vi.fn(ok), desfazer: vi.fn(ok), apagar: vi.fn(ok) }
}
const base = { membros: MEMBROS, hoje: HOJE }

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('QuadroLembretes: filho', () => {
  it('marca o lembrete que recebeu como feito', async () => {
    const a = acoes()
    render(<QuadroLembretes {...base} lembretes={[lem()]} eu="leo" papel="filho" acoes={a} />)
    expect(screen.getByText('Levar o uniforme')).toBeTruthy()
    expect(screen.getByText('Amanhã, 07:30')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Feito' }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith('l1'))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('não edita nem apaga o que o adulto criou', () => {
    render(<QuadroLembretes {...base} lembretes={[lem()]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
  })
  it('cria para si, sem "Para quem" nem "Da família"', async () => {
    const a = acoes()
    render(<QuadroLembretes {...base} lembretes={[]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo lembrete' }))
    expect(screen.queryByLabelText('Para quem')).toBeNull()
    expect(screen.queryByLabelText(/Da família/)).toBeNull()
    fireEvent.change(screen.getByLabelText('Do que você quer ser lembrado?'), { target: { value: 'Treino' } })
    fireEvent.change(screen.getByLabelText('Repete'), { target: { value: 'semanal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar lembrete' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith({ titulo: 'Treino', dia: HOJE, hora: '', repete: 'semanal', daFamilia: false, responsavelId: 'leo' }))
    await waitFor(() => expect(screen.queryByLabelText('Do que você quer ser lembrado?')).toBeNull())
  })
  it('desfaz um lembrete feito', async () => {
    const a = acoes()
    render(<QuadroLembretes {...base} lembretes={[lem({ feitoEm: '2026-12-04T09:00:00Z' })]} eu="leo" papel="filho" acoes={a} />)
    expect(screen.getByText('Feito')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(a.desfazer).toHaveBeenCalledWith('l1'))
  })
})

describe('QuadroLembretes: adulto', () => {
  it('cria da família para um filho', async () => {
    const a = acoes()
    render(<QuadroLembretes {...base} lembretes={[]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo lembrete' }))
    const quem = screen.getByLabelText('Para quem') as HTMLSelectElement
    expect(Array.from(quem.options).map((o) => o.textContent)).toEqual(['Eu', 'Léo', 'Bia'])
    fireEvent.change(quem, { target: { value: 'bia' } })
    fireEvent.change(screen.getByLabelText('Do que você quer ser lembrado?'), { target: { value: 'Reunião da escola' } })
    fireEvent.click(screen.getByLabelText(/Da família/))
    fireEvent.click(screen.getByRole('button', { name: 'Criar lembrete' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Reunião da escola', responsavelId: 'bia', daFamilia: true })))
  })
  it('não marca o lembrete do filho como feito, mas edita e apaga o que criou', async () => {
    const a = acoes()
    window.confirm = vi.fn(() => true)
    render(<QuadroLembretes {...base} lembretes={[lem()]} eu="ana" papel="adulto" acoes={a} />)
    expect(screen.queryByRole('button', { name: 'Feito' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    await waitFor(() => expect(a.apagar).toHaveBeenCalledWith('l1'))
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect((screen.getByLabelText('Do que você quer ser lembrado?') as HTMLInputElement).value).toBe('Levar o uniforme')
    fireEvent.change(screen.getByLabelText('Do que você quer ser lembrado?'), { target: { value: 'Levar o tênis' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.editar).toHaveBeenCalledWith({ id: 'l1', titulo: 'Levar o tênis', dia: '2026-12-05', hora: '07:30', repete: 'nao', daFamilia: false, responsavelId: 'leo' }))
  })
  it('mostra atrasado em destaque, a repetição e se é da família', () => {
    render(<QuadroLembretes {...base} lembretes={[lem({ dia: '2026-12-02', repete: 'semanal', daFamilia: true })]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.getByText('Atrasado há 2 dias, 07:30')).toBeTruthy()
    expect(screen.getByText(/toda semana · da família/)).toBeTruthy()
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.criar = vi.fn(async () => ({ ok: false as const, erro: 'Esse dia já passou.' }))
    render(<QuadroLembretes {...base} lembretes={[]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo lembrete' }))
    fireEvent.change(screen.getByLabelText('Do que você quer ser lembrado?'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar lembrete' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Esse dia já passou.')
  })
})

describe('QuadroLembretes: tablet', () => {
  it('só vê: sem botões', () => {
    render(<QuadroLembretes {...base} lembretes={[lem({ daFamilia: true })]} eu="tab" papel="quadro" acoes={acoes()} />)
    expect(screen.getByText('Levar o uniforme')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('lista vazia', () => {
    render(<QuadroLembretes {...base} lembretes={[]} eu="tab" papel="quadro" acoes={acoes()} />)
    expect(screen.getByText('Nenhum lembrete por enquanto.')).toBeTruthy()
  })
})
