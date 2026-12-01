import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarRendaAcao: vi.fn(), salvarConfigCartaoAcao: vi.fn() }))

import { avaliarSaude } from '@/lib/financas/saude'
import { ConfiguracaoSaude } from './ConfiguracaoSaude'
import { FormRenda } from './FormulariosSaude'
import { PainelSaude } from './PainelSaude'

const entrada = {
  renda: 8000 as number | null, gastoDoMes: 2000, gastosPorGrupo: [{ grupo: 'Mercado', total: 900 }, { grupo: 'Comer fora', total: 300 }],
  diaDoMes: 10, diasNoMes: 30, orcamentos: { Mercado: 1000, 'Comer fora': 250 }, investido: 12000,
  mediaMensal: { media: 4000, mesesUsados: 3 } as { media: number; mesesUsados: number } | null, fatura: 3400 as number | null, parcelasFuturas: 600,
}

describe('PainelSaude', () => {
  it('com renda: mostra quanto ainda dá para gastar, ritmo, orçamento, reserva e cartão', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} mesAtual="2026-11" alertas={[]} />)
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
    render(<PainelSaude saude={avaliarSaude({ ...entrada, renda: null })} renda={null} investido={12000} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Comece pela renda')).toBeTruthy()
    expect(screen.queryByText('Ritmo do mês')).toBeNull()
    expect(screen.queryByText('Peso do cartão')).toBeNull()
  })
  it('quando passa da renda, avisa com palavras e não só com cor', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, gastoDoMes: 9000 })} renda={8000} investido={0} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Passou da renda em')).toBeTruthy()
    expect(screen.getByText('Acima da renda')).toBeTruthy()
  })
  it('sem meses completos, explica em vez de inventar a reserva', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, mediaMensal: null })} renda={8000} investido={12000} mesAtual="2026-11" alertas={[]} />)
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
})

describe('configuração da saúde (folha do ⋮)', () => {
  it('traz só a renda e aponta para a tela de Orçamentos', () => {
    render(<ConfiguracaoSaude renda={8000} mesAtual="2026-11" />)
    expect(screen.getByLabelText(/Renda mensal da casa/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Remover teto/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Abrir Orçamentos' }).getAttribute('href')).toBe('/contas/orcamentos')
  })
})

describe('tetos por subcategoria na tela da saúde', () => {
  it('mostra a subcategoria só onde há teto, com o nome do grupo antes', () => {
    const saude = avaliarSaude({
      ...entrada,
      orcamentos: { Mercado: 1000 },
      orcamentosSub: { Mercado: { Hortifruti: 200 } },
      gastosPorSub: [{ grupo: 'Mercado', sub: 'Hortifruti', total: 210 }, { grupo: 'Mercado', sub: 'Açougue', total: 300 }],
    })
    render(<PainelSaude saude={saude} renda={8000} investido={0} mesAtual="2026-11" alertas={[]} />)
    expect(screen.getByText('Mercado › Hortifruti')).toBeTruthy()
    expect(screen.queryByText(/Açougue/)).toBeNull()
    expect(screen.getAllByText(/acima do teto/).length).toBeGreaterThan(0)
  })
  it('o ⋮ da Saúde abre os Orçamentos', async () => {
    const u = userEvent.setup()
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" alertas={[]} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(screen.getByRole('link', { name: /Orçamentos por categoria/ }).getAttribute('href')).toBe('/contas/orcamentos')
  })
})
