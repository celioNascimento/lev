import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarRendaAcao: vi.fn(), salvarOrcamentoAcao: vi.fn(), removerOrcamentoAcao: vi.fn(), salvarConfigCartaoAcao: vi.fn() }))

import { avaliarSaude, sugerirTeto } from '@/lib/financas/saude'
import { ConfiguracaoSaude } from './ConfiguracaoSaude'
import { FormOrcamento, FormRenda } from './FormulariosSaude'
import { PainelSaude } from './PainelSaude'

const entrada = {
  renda: 8000 as number | null, gastoDoMes: 2000, gastosPorGrupo: [{ grupo: 'Mercado', total: 900 }, { grupo: 'Comer fora', total: 300 }],
  diaDoMes: 10, diasNoMes: 30, orcamentos: { Mercado: 1000, 'Comer fora': 250 }, investido: 12000,
  mediaMensal: { media: 4000, mesesUsados: 3 } as { media: number; mesesUsados: number } | null, fatura: 3400 as number | null, parcelasFuturas: 600,
}
const grupos = ['Mercado', 'Comer fora', 'Outros']

describe('PainelSaude', () => {
  it('com renda: mostra quanto ainda dá para gastar, ritmo, orçamento, reserva e cartão', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} grupos={grupos} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Ainda dá para gastar')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Saúde financeira' })).toBeTruthy()
    expect(screen.getByText('Tranquilo')).toBeTruthy()
    expect(screen.getByText(/acima do teto/)).toBeTruthy() // Comer fora 120%
    expect(screen.getByText(/perto do teto/)).toBeTruthy() // Mercado 90%
    expect(screen.getByText('3 meses')).toBeTruthy()
    expect(screen.getByText(/42,5%/)).toBeTruthy()
    // As configurações saíram da tela: ficam na folha do ⋮
    expect(screen.queryByRole('button', { name: /Remover teto/ })).toBeNull()
    expect(screen.queryByLabelText(/Renda mensal da casa/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeTruthy()
  })
  it('sem renda: pede a renda primeiro e não mostra o que depende dela', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, renda: null })} renda={null} investido={12000} grupos={grupos} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Comece pela renda')).toBeTruthy()
    expect(screen.queryByText('Ritmo do mês')).toBeNull()
    expect(screen.queryByText('Peso do cartão')).toBeNull()
  })
  it('quando passa da renda, avisa com palavras e não só com cor', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, gastoDoMes: 9000 })} renda={8000} investido={0} grupos={grupos} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Passou da renda em')).toBeTruthy()
    expect(screen.getByText('Acima da renda')).toBeTruthy()
  })
  it('sem meses completos, explica em vez de inventar a reserva', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, mediaMensal: null })} renda={8000} investido={12000} grupos={grupos} mesAtual="2026-11" alertas={[]} />)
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

describe('configuração da saúde (folha do ⋮)', () => {
  const saude = avaliarSaude(entrada)
  const medias = { Mercado: { media: 912.34, mesesUsados: 3 } }
  it('lista renda e tetos, com remover', () => {
    render(<ConfiguracaoSaude renda={8000} mesAtual="2026-11" orcamentos={saude.orcamentos} grupos={grupos} medias={medias} />)
    expect(screen.getByLabelText(/Renda mensal da casa/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Remover teto de Mercado/ })).toBeTruthy()
  })
  it('sugere o teto pela média e só grava quando a pessoa salva', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<FormOrcamento grupos={grupos} medias={medias} acao={acao} />)
    expect(screen.getByText(/Média dos últimos 3 meses completos/)).toBeTruthy()
    await u.click(screen.getByRole('button', { name: /Usar R\$\s*920,00/ }))
    expect((screen.getByLabelText('Teto mensal') as HTMLInputElement).value).toBe('920')
    expect(acao).not.toHaveBeenCalled()
    await u.click(screen.getByRole('button', { name: 'Salvar teto' }))
    expect(acao).toHaveBeenCalledWith({ grupo: 'Mercado', teto: '920' })
  })
  it('sem média para a categoria, não mostra sugestão', () => {
    render(<FormOrcamento grupos={['Outros']} medias={medias} />)
    expect(screen.queryByText(/Média dos últimos/)).toBeNull()
  })
  it('arredonda o teto para cima, de 10 em 10', () => {
    expect([912.34, 920, 5, 0.5].map(sugerirTeto)).toEqual([920, 920, 10, 10])
  })
})
