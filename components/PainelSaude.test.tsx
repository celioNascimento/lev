import { render, screen, within } from '@testing-library/react'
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
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} mesAtual="2026-11" conferir={0} />)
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
    render(<PainelSaude saude={avaliarSaude({ ...entrada, renda: null })} renda={null} investido={12000} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText('Comece pela renda')).toBeTruthy()
    expect(screen.queryByText('Ritmo do mês')).toBeNull()
    expect(screen.queryByText('Peso do cartão')).toBeNull()
  })
  it('quando passa da renda, avisa com palavras e não só com cor', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, gastoDoMes: 9000 })} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText('Passou da renda em')).toBeTruthy()
    expect(screen.getByText('Acima da renda')).toBeTruthy()
  })
  it('sem meses completos, explica em vez de inventar a reserva', () => {
    render(<PainelSaude saude={avaliarSaude({ ...entrada, mediaMensal: null })} renda={8000} investido={12000} mesAtual="2026-11" conferir={0} />)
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
    render(<PainelSaude saude={saude} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText('Mercado › Hortifruti')).toBeTruthy()
    expect(screen.queryByText(/Açougue/)).toBeNull()
    expect(screen.getAllByText(/acima do teto/).length).toBeGreaterThan(0)
  })
  it('o ⋮ da Saúde abre os Orçamentos', async () => {
    const u = userEvent.setup()
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(screen.getByRole('link', { name: /Orçamentos por categoria/ }).getAttribute('href')).toBe('/contas/orcamentos')
  })
})

describe('Saúde reorganizada (alertas primeiro, ritmo compacto, outras leituras)', () => {
  const seteGrupos = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  const muitos = {
    ...entrada,
    gastosPorGrupo: seteGrupos.map((grupo, i) => ({ grupo, total: 100 + i * 100 })), // 100%...700% de um teto de 100
    orcamentos: Object.fromEntries(seteGrupos.map((grupo) => [grupo, 100])),
  }

  it('mostra só os 3 orçamentos com maior % usada e leva aos demais por "Ver todos"', () => {
    render(<PainelSaude saude={avaliarSaude(muitos)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    // G (700%), F e E aparecem; D, C, B e A ficam de fora
    for (const g of ['G', 'F', 'E']) expect(screen.getByText(g)).toBeTruthy()
    expect(screen.queryByText('D')).toBeNull()
    expect(screen.queryByText('B')).toBeNull()
    expect(screen.queryByText('A')).toBeNull()
    const link = screen.getByRole('link', { name: /Ver todos os orçamentos \(7\)/ })
    expect(link.getAttribute('href')).toBe('/contas/orcamentos')
    expect(screen.getByText('7 em alerta')).toBeTruthy()
  })
  it('com 3 ou menos, não mostra "Ver todos"; sem alerta, diz que está tudo certo', () => {
    const calmo = avaliarSaude({ ...entrada, gastosPorGrupo: [{ grupo: 'Mercado', total: 100 }], orcamentos: { Mercado: 1000 } })
    render(<PainelSaude saude={calmo} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.queryByRole('link', { name: /Ver todos os orçamentos/ })).toBeNull()
    expect(screen.getByText('Tudo certo')).toBeTruthy()
    expect(screen.getByText(/dentro do teto/)).toBeTruthy()
  })
  it('o orçamento vem antes do ritmo do mês, e as leituras de reserva e cartão ficam num card só', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} mesAtual="2026-11" conferir={0} />)
    const orcamento = screen.getByRole('heading', { name: 'Orçamento por categoria' })
    const ritmo = screen.getByRole('heading', { name: 'Ritmo do mês' })
    expect(orcamento.compareDocumentPosition(ritmo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const outras = screen.getByRole('region', { name: 'Outras leituras' })
    expect(outras.textContent).toContain('Reserva de emergência')
    expect(outras.textContent).toContain('Peso do cartão')
    expect(screen.queryByRole('heading', { name: 'Reserva de emergência' })).toBeNull()
  })
  it('o ritmo é uma linha compacta: percentual e projeção, sem o parágrafo repetido', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText(/Projeção do fim do mês/)).toBeTruthy()
    expect(screen.queryByText(/No ritmo atual, o mês fecha em/)).toBeNull()
  })
  it('o ritmo não repete o gasto nem o % da renda que o topo já mostra', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.queryByText(/da renda\. Projeção/)).toBeNull()
  })
  it('o peso do cartão não repete o valor da fatura (já está na aba Cartão), só as parcelas futuras', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText(/parte da renda mensal que a fatura atual ocupa/)).toBeTruthy()
    expect(screen.queryByText(/3\.400,00/)).toBeNull()
    expect(screen.getByText(/600,00 em parcelas futuras/)).toBeTruthy()
  })
  it('a explicação longa da reserva fica atrás de "Saiba mais"', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={12000} mesAtual="2026-11" conferir={0} />)
    expect(screen.getByText('Saiba mais')).toBeTruthy()
    expect(screen.getByText(/parte pode não ter resgate imediato/)).toBeTruthy()
  })
})

describe('Conferência fora da Saúde (tela própria)', () => {
  it('a aba não mostra mais o card de Conferência', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={4} />)
    expect(screen.queryByRole('region', { name: 'Conferência dos lançamentos' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Conferência' })).toBeNull()
  })
  it('a tela não termina mais com o card Acompanhar', () => {
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={3} />)
    expect(screen.queryByRole('region', { name: 'Acompanhar' })).toBeNull()
  })
  it('o ⋮ leva à Conferência e mostra quantos pontos há, com o ponto de aviso', async () => {
    const u = userEvent.setup()
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={3} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const linha = within(screen.getByRole('dialog', { name: 'Mais ações' })).getByRole('link', { name: /^Conferir lançamentos/ })
    expect(linha.getAttribute('href')).toBe('/contas/conferencia')
    expect(within(linha).getByText('3')).toBeTruthy()
    expect(within(linha).getByText('Pede atenção')).toBeTruthy()
  })
  it('sem pontos, a linha continua no ⋮, sem número nem ponto', async () => {
    const u = userEvent.setup()
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={0} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const linha = within(screen.getByRole('dialog', { name: 'Mais ações' })).getByRole('link', { name: /^Conferir lançamentos/ })
    expect(linha.getAttribute('href')).toBe('/contas/conferencia')
    expect(within(linha).queryByText('Pede atenção')).toBeNull()
  })
  it('o ⋮ leva a Orçamentos, lança à mão e abre a configuração da saúde', async () => {
    const u = userEvent.setup()
    render(<PainelSaude saude={avaliarSaude(entrada)} renda={8000} investido={0} mesAtual="2026-11" conferir={3} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: /^Orçamentos por categoria/ }).getAttribute('href')).toBe('/contas/orcamentos')
    expect(menu.getByRole('link', { name: 'Lançar gasto ou entrada à mão' }).getAttribute('href')).toBe('/contas/lancamento')
    expect(menu.getByRole('button', { name: /^Configurar saúde financeira/ })).toBeTruthy()
  })
})
