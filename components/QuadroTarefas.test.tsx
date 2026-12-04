import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesTarefas } from '@/hooks/useTarefas'
import type { Membro } from '@/lib/quadro/agenda'
import type { Tarefa } from '@/lib/quadro/tarefas'
import { QuadroTarefas } from './QuadroTarefas'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ criarTarefaAcao: vi.fn(), marcarTarefaAcao: vi.fn(), conferirTarefaAcao: vi.fn(), apagarTarefaAcao: vi.fn(), editarTarefaAcao: vi.fn(), privacidadeTarefaAcao: vi.fn() }))

const HOJE = '2026-12-04'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'bia', nome: 'Bia', papel: 'filho' },
  { userId: 'tab', nome: 'Sala', papel: 'quadro' },
]
const tar = (o: Partial<Tarefa> = {}): Tarefa => ({ id: 't1', responsavelId: 'leo', criadoPor: 'ana', titulo: 'Dever de casa', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...o })

function acoes(): AcoesTarefas {
  const ok = async () => ({ ok: true as const })
  return { criar: vi.fn(ok), editar: vi.fn(ok), marcar: vi.fn(ok), conferir: vi.fn(ok), privacidade: vi.fn(ok), apagar: vi.fn(ok) }
}
const base = { membros: MEMBROS, hoje: HOJE }

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('QuadroTarefas: filho', () => {
  it('marca a própria tarefa como feita', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="leo" papel="filho" acoes={a} />)
    expect(screen.getByText('Dever de casa')).toBeTruthy()
    expect(screen.getByText(/Matemática · Você/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Já fiz' }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith({ id: 't1', feita: true }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('não vê "Já fiz" na tarefa do irmão nem botões de conferir', () => {
    render(<QuadroTarefas {...base} tarefas={[tar({ responsavelId: 'bia' }), tar({ id: 't2', responsavelId: 'leo', feitaEm: 'x' })]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: 'Já fiz' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Conferir' })).toBeNull()
    expect(screen.getByText('Esperando conferência')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy()
  })
  it('só vê "Apagar" na tarefa que ele mesmo criou', () => {
    render(<QuadroTarefas {...base} tarefas={[tar({ criadoPor: 'ana' }), tar({ id: 't2', criadoPor: 'leo', titulo: 'Arrumar a mochila' })]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getAllByRole('button', { name: 'Apagar' }).length).toBe(1)
  })
  it('cria tarefa para si, sem escolher "Para quem"', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    expect(screen.queryByLabelText('Para quem')).toBeNull()
    fireEvent.change(screen.getByLabelText('O que precisa ser feito?'), { target: { value: 'Estudar inglês' } })
    fireEvent.click(screen.getByLabelText('Repete toda semana'))
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith({ titulo: 'Estudar inglês', materia: '', prazo: HOJE, repeteSemanal: true, privada: false, responsavelId: 'leo' }))
    await waitFor(() => expect(screen.queryByLabelText('O que precisa ser feito?')).toBeNull())
  })
})

describe('QuadroTarefas: adulto', () => {
  it('cria tarefa para um filho', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    const quem = screen.getByLabelText('Para quem') as HTMLSelectElement
    expect(Array.from(quem.options).map((o) => o.textContent)).toEqual(['Eu', 'Léo', 'Bia'])
    fireEvent.change(quem, { target: { value: 'bia' } })
    fireEvent.change(screen.getByLabelText('O que precisa ser feito?'), { target: { value: 'Lição' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Lição', responsavelId: 'bia' })))
  })
  it('confere e devolve a tarefa feita', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[tar({ feitaEm: '2026-12-04T09:00:00Z' })]} eu="ana" papel="adulto" acoes={a} />)
    expect(screen.getByText('Feita, esperando conferência')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Conferir' }))
    await waitFor(() => expect(a.conferir).toHaveBeenCalledWith('t1'))
    fireEvent.click(screen.getByRole('button', { name: 'Devolver' }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith({ id: 't1', feita: false }))
  })
  it('não marca a tarefa do filho como feita (só confere)', () => {
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: 'Já fiz' })).toBeNull()
    expect(screen.getByText(/Matemática · Léo/)).toBeTruthy()
  })
  it('mostra atrasada em destaque e a conferida riscada', () => {
    render(<QuadroTarefas {...base} tarefas={[tar({ prazo: '2026-12-02' }), tar({ id: 't2', titulo: 'Lixo', feitaEm: 'x', conferidaEm: '2026-12-03T10:00:00Z' })]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.getByText('Atrasada 2 dias')).toBeTruthy()
    expect(screen.getByText('Conferida')).toBeTruthy()
  })
  it('apaga depois de confirmar', async () => {
    const a = acoes()
    window.confirm = vi.fn(() => true)
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    await waitFor(() => expect(a.apagar).toHaveBeenCalledWith('t1'))
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.criar = vi.fn(async () => ({ ok: false as const, erro: 'Esse prazo já passou.' }))
    render(<QuadroTarefas {...base} tarefas={[]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    fireEvent.change(screen.getByLabelText('O que precisa ser feito?'), { target: { value: 'Lição' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Esse prazo já passou.')
  })
})

describe('QuadroTarefas: editar e privacidade', () => {
  it('adulto edita a tarefa no lugar do cartão e salva', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect((screen.getByLabelText('O que precisa ser feito?') as HTMLInputElement).value).toBe('Dever de casa')
    fireEvent.change(screen.getByLabelText('O que precisa ser feito?'), { target: { value: 'Dever de inglês' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.editar).toHaveBeenCalledWith({ id: 't1', titulo: 'Dever de inglês', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, privada: false, responsavelId: 'leo' }))
    await waitFor(() => expect(screen.queryByLabelText('O que precisa ser feito?')).toBeNull())
  })
  it('cancelar a edição não chama o servidor', () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="ana" papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(a.editar).not.toHaveBeenCalled()
    expect(screen.getByText('Dever de casa')).toBeTruthy()
  })
  it('filho só edita a tarefa que criou para si', () => {
    render(<QuadroTarefas {...base} tarefas={[tar({ criadoPor: 'ana' }), tar({ id: 't2', criadoPor: 'leo', titulo: 'Mochila' })]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getAllByRole('button', { name: 'Editar' }).length).toBe(1)
  })
  it('o dono esconde a tarefa do irmão e depois mostra de novo', async () => {
    const a = acoes()
    const { rerender } = render(<QuadroTarefas {...base} tarefas={[tar()]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Esconder do irmão' }))
    await waitFor(() => expect(a.privacidade).toHaveBeenCalledWith({ id: 't1', privada: true }))
    rerender(<QuadroTarefas {...base} tarefas={[tar({ privada: true })]} eu="leo" papel="filho" acoes={a} />)
    expect(screen.getByText(/· privada/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar para a família' }))
    await waitFor(() => expect(a.privacidade).toHaveBeenCalledWith({ id: 't1', privada: false }))
  })
  it('o irmão não tem botão de privacidade na tarefa do outro', () => {
    render(<QuadroTarefas {...base} tarefas={[tar()]} eu="bia" papel="filho" acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: 'Esconder do irmão' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })
  it('cria já privada', async () => {
    const a = acoes()
    render(<QuadroTarefas {...base} tarefas={[]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    fireEvent.change(screen.getByLabelText('O que precisa ser feito?'), { target: { value: 'Segredo' } })
    fireEvent.click(screen.getByLabelText('Só quem recebeu e os adultos veem'))
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Segredo', privada: true })))
  })
})

describe('QuadroTarefas: tablet', () => {
  it('só vê: sem botões de ação', () => {
    render(<QuadroTarefas {...base} tarefas={[tar(), tar({ id: 't2', feitaEm: 'x' })]} eu="tab" papel="quadro" acoes={acoes()} />)
    expect(screen.getAllByText('Dever de casa').length).toBe(2)
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('lista vazia', () => {
    render(<QuadroTarefas {...base} tarefas={[]} eu="tab" papel="quadro" acoes={acoes()} />)
    expect(screen.getByText('Nenhuma tarefa por enquanto.')).toBeTruthy()
  })
})
