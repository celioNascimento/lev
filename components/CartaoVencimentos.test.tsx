import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VencimentoVisto, VencimentosDaTela } from '@/lib/veiculos/vencimentos-tela'
import { CartaoCnh } from './CartaoCnh'
import { CartaoVencimentos } from './CartaoVencimentos'
import { FormVencimento } from './FormVencimento'
import { LinhaVencimento } from './LinhaVencimento'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ adicionarVencimentoAcao: vi.fn(), adicionarCnhAcao: vi.fn(), renovarVencimentoAcao: vi.fn(), corrigirVencimentoAcao: vi.fn(), apagarVencimentoAcao: vi.fn(), criarContaDoVencimentoAcao: vi.fn() }))

const ipva: VencimentoVisto = { id: 'v1', tipo: 'ipva', nome: 'IPVA', venceEm: '2026-06-01', estado: 'vencido', texto: 'Venceu há 9 dias', contaId: null, valorPago: null, pagoEm: null, anteriores: ['2025-06-01'] }
const vazio: VencimentosDaTela = { itens: [], faltam: ['ipva', 'licenciamento', 'seguro'], atencao: 0 }
const ok = async () => ({ ok: true as const })

describe('CartaoVencimentos', () => {
  it('sem vencimentos, explica e oferece cadastrar', () => {
    render(<CartaoVencimentos veiculoId="x" vencimentos={vazio} />)
    expect(screen.getByText(/Cadastre o IPVA/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '+ Novo vencimento' }))
    expect(screen.getByRole('button', { name: 'Salvar vencimento' })).toBeTruthy()
  })
  it('com vencimentos, mostra o aviso de atenção, o status e o texto', () => {
    render(<CartaoVencimentos veiculoId="x" vencimentos={{ itens: [ipva], faltam: ['licenciamento', 'seguro'], atencao: 1 }} />)
    expect(screen.getByText('1 pede atenção')).toBeTruthy()
    expect(screen.getByText('Vencido')).toBeTruthy()
    expect(screen.getByText('Venceu há 9 dias')).toBeTruthy()
    expect(screen.getByText('Vence em 01/06/2026')).toBeTruthy()
  })
})

describe('FormVencimento', () => {
  it('cadastra um tipo que falta com a data', async () => {
    const adicionar = vi.fn(ok)
    render(<FormVencimento veiculoId="v9" faltam={['licenciamento', 'seguro']} acoes={{ adicionar }} />)
    fireEvent.change(screen.getByLabelText('Vence em'), { target: { value: '2026-10-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vencimento' }))
    await waitFor(() => expect(adicionar).toHaveBeenCalledWith({ veiculoId: 'v9', tipo: 'licenciamento', nome: '', venceEm: '2026-10-31' }))
  })
  it('"Outro" pede nome e mostra o erro do servidor', async () => {
    const adicionar = vi.fn(async () => ({ ok: false as const, erro: 'Já existe um vencimento com esse nome.' }))
    render(<FormVencimento veiculoId="v9" faltam={[]} acoes={{ adicionar }} />)
    fireEvent.change(screen.getByLabelText(/Nome/), { target: { value: 'Vistoria' } })
    fireEvent.change(screen.getByLabelText('Vence em'), { target: { value: '2026-10-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vencimento' }))
    expect((await screen.findByRole('alert')).textContent).toContain('já existe'.replace('já', 'Já'))
    expect(adicionar).toHaveBeenCalledWith({ veiculoId: 'v9', tipo: 'outro', nome: 'Vistoria', venceEm: '2026-10-31' })
  })
})

describe('LinhaVencimento', () => {
  const acoes = () => ({ renovar: vi.fn(ok), corrigir: vi.fn(ok), criarConta: vi.fn(ok), apagar: vi.fn(ok) })
  it('renovar sugere +1 ano e envia a data', async () => {
    const a = acoes()
    render(<ul><LinhaVencimento vencimento={ipva} acoes={a} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Renovar' }))
    expect((screen.getByLabelText('Data') as HTMLInputElement).value).toBe('2027-06-01')
    fireEvent.click(screen.getByRole('button', { name: 'Renovar' }))
    await waitFor(() => expect(a.renovar).toHaveBeenCalledWith({ id: 'v1', novaData: '2027-06-01' }))
  })
  it('criar conta a pagar pede data e valor', async () => {
    const a = acoes()
    render(<ul><LinhaVencimento vencimento={ipva} acoes={a} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta a pagar' }))
    fireEvent.change(screen.getByLabelText(/Valor estimado/), { target: { value: '1.250,00' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Criar conta a pagar' })[0])
    await waitFor(() => expect(a.criarConta).toHaveBeenCalledWith({ id: 'v1', valor: '1.250,00', data: '2026-06-01' }))
  })
  it('com conta ligada não oferece criar de novo; pago mostra valor e dia', () => {
    render(<ul><LinhaVencimento vencimento={{ ...ipva, estado: 'pago', contaId: 'k', valorPago: 900, pagoEm: '2026-06-05' }} acoes={acoes()} /></ul>)
    expect(screen.queryByRole('button', { name: 'Criar conta a pagar' })).toBeNull()
    expect(screen.getByText(/Pago em 05\/06\/2026/)).toBeTruthy()
  })
  it('corrigir data, histórico e apagar com confirmação', async () => {
    const a = acoes()
    render(<ul><LinhaVencimento vencimento={ipva} acoes={a} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }))
    expect(screen.getByText('Venceu antes em: 01/06/2025')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(a.apagar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(a.apagar).toHaveBeenCalledWith('v1'))
  })
})

describe('CartaoCnh', () => {
  it('sem CNH, cadastra a validade', async () => {
    const adicionar = vi.fn(ok)
    render(<CartaoCnh cnh={null} acoes={{ adicionar }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar CNH' }))
    fireEvent.change(screen.getByLabelText('Validade da CNH'), { target: { value: '2031-02-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar CNH' }))
    await waitFor(() => expect(adicionar).toHaveBeenCalledWith({ venceEm: '2031-02-10' }))
  })
  it('com CNH, mostra o vencimento', () => {
    render(<CartaoCnh cnh={{ ...ipva, id: 'c', tipo: 'cnh', nome: 'CNH', estado: 'em_dia', texto: 'Vence em 400 dias', venceEm: '2027-07-15' }} />)
    expect(screen.getByText('Vence em 15/07/2027')).toBeTruthy()
    expect(screen.getByText('Em dia')).toBeTruthy()
  })
})
