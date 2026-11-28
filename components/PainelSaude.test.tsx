import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarRendaAcao: vi.fn(), salvarOrcamentoAcao: vi.fn(), removerOrcamentoAcao: vi.fn(), salvarConfigCartaoAcao: vi.fn() }))

import { avaliarSaude } from '@/lib/financas/saude'
import { FormFatura, FormOrcamento, FormRenda } from './FormulariosSaude'
import { PainelSaude } from './PainelSaude'

const entrada = {
  renda: 8000 as number | null, gastoDoMes: 2000, gastosPorGrupo: [{ grupo: 'Mercado', total: 900 }, { grupo: 'Comer fora', total: 300 }],
  diaDoMes: 10, diasNoMes: 30, orcamentos: { Mercado: 1000, 'Comer fora': 250 }, investido: 12000,
  mediaMensal: { media: 4000, mesesUsados: 3 } as { media: number; mesesUsados: number } | null, fatura: 3400 as number | null, parcelasFuturas: 600,
}
const grupos = ['Mercado', 'Comer fora', 'Outros']

describe('PainelSaude', () => {
  it('com renda: mostra quanto ainda dá para gastar, ritmo, orçamento, reserva e cartão', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} grupos={grupos} mesAtual="2026-11" />)
    expect(screen.getByText('Ainda dá para gastar este mês')).toBeTruthy()
    expect(screen.getByText('Tranquilo')).toBeTruthy()
    expect(screen.getByText(/acima do teto/)).toBeTruthy() // Comer fora 120%
    expect(screen.getByText(/perto do teto/)).toBeTruthy() // Mercado 90%
    expect(screen.getByText('3 meses')).toBeTruthy()
    expect(screen.getByText(/42,5%/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Remover teto de Mercado/ })).toBeTruthy()
  })
  it('sem renda: pede a renda primeiro e não mostra o que depende dela', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, renda: null })} renda={null} investido={12000} grupos={grupos} mesAtual="2026-11" />)
    expect(screen.getByText('Comece pela renda')).toBeTruthy()
    expect(screen.queryByText('Ritmo do mês')).toBeNull()
    expect(screen.queryByText('Peso do cartão')).toBeNull()
  })
  it('quando passa da renda, avisa com palavras e não só com cor', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, gastoDoMes: 9000 })} renda={8000} investido={0} grupos={grupos} mesAtual="2026-11" />)
    expect(screen.getByText('Passou da renda em')).toBeTruthy()
    expect(screen.getByText('Acima da renda')).toBeTruthy()
  })
  it('sem meses completos, explica em vez de inventar a reserva', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, mediaMensal: null })} renda={8000} investido={12000} grupos={grupos} mesAtual="2026-11" />)
    expect(screen.getByText(/Ainda não há meses completos/)).toBeTruthy()
  })
})

describe('formulários', () => {
  it('renda envia o texto digitado e o mês atual', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<FormRenda mesAtual="2026-11" valorAtual={null} acao={acao} />)
    await u.type(screen.getByLabelText(/Renda mensal da casa/), '8.500,50')
    await u.click(screen.getByRole('button', { name: 'Salvar renda' }))
    expect(acao).toHaveBeenCalledWith({ valor: '8.500,50', desdeMes: '2026-11' })
    expect((await screen.findByRole('status')).textContent).toBe('Salvo.')
  })
  it('mostra o erro do servidor', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Informe um valor maior que zero.' }))
    const u = userEvent.setup()
    render(<FormRenda mesAtual="2026-11" valorAtual={null} acao={acao} />)
    await u.click(screen.getByRole('button', { name: 'Salvar renda' }))
    expect((await screen.findByRole('alert')).textContent).toContain('maior que zero')
  })
  it('orçamento envia categoria e teto e limpa o campo', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<FormOrcamento grupos={grupos} acao={acao} />)
    await u.selectOptions(screen.getByLabelText('Categoria'), 'Comer fora')
    await u.type(screen.getByLabelText('Teto mensal'), '1.200')
    await u.click(screen.getByRole('button', { name: 'Salvar teto' }))
    expect(acao).toHaveBeenCalledWith({ grupo: 'Comer fora', teto: '1.200' })
    expect((screen.getByLabelText('Teto mensal') as HTMLInputElement).value).toBe('')
  })
})

describe('FormFatura', () => {
  it('mostra o padrão (último dia, vence dia 7) e envia o que a pessoa escolher', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormFatura atual={{ fechamento: null, vencimento: 7 }} acao={acao} />)
    expect((screen.getByLabelText('A fatura fecha') as HTMLSelectElement).value).toBe('ultimo')
    const venc = screen.getByLabelText('A fatura vence no dia') as HTMLInputElement
    expect(venc.value).toBe('7')
    await userEvent.clear(venc)
    await userEvent.type(venc, '10')
    await userEvent.selectOptions(screen.getByLabelText('A fatura fecha'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar fatura' }))
    expect(acao).toHaveBeenCalledWith({ fechamento: '25', vencimento: '10' })
    expect(await screen.findByText('Salvo.')).toBeTruthy()
  })
})
