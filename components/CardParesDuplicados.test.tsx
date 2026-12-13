import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ previaParAcao: vi.fn(), consolidarParAcao: vi.fn(), recusarParAcao: vi.fn() }))

import type { AcoesConciliacao } from '@/hooks/useParesDuplicados'
import type { ParSuspeito } from '@/lib/financas/pares-manual-banco'
import { CardParesDuplicados } from './CardParesDuplicados'

const herda = { categoria: 1, observacao: 1, tags: 0, ajustes: 0, fatura: 0, projeto: 0, veiculo: 0 }
const candidato = { id: 'b1', descricao: 'PADARIA CENTRAL', dia: '2026-12-12', valor: 42.5, contaId: 'c1', mesmaConta: true, dias: 2, compartilhado: false, conflitos: [] as ParSuspeito['candidatos'][number]['conflitos'] }
const par: ParSuspeito = { chave: 'm1', manual: { id: 'm1', descricao: 'Padaria', dia: '2026-12-10', valor: 42.5, contaId: 'c0', direcao: 'saida' }, candidatos: [candidato], ambiguo: false }

function acoesFalsas(sobre: Partial<AcoesConciliacao> = {}): AcoesConciliacao {
  return {
    previa: vi.fn().mockResolvedValue({ ok: true, executado: false, herda }),
    consolidar: vi.fn().mockResolvedValue({ ok: true, executado: true, herda }),
    recusar: vi.fn().mockResolvedValue({ ok: true }),
    ...sobre,
  } as AcoesConciliacao
}

describe('CardParesDuplicados', () => {
  it('sem pares, não mostra nada', () => {
    const { container } = render(<CardParesDuplicados pares={[]} acoes={acoesFalsas()} />)
    expect(container.innerHTML).toBe('')
  })

  it('mostra o gasto à mão e o do banco, com os valores e as datas', () => {
    render(<CardParesDuplicados pares={[par]} acoes={acoesFalsas()} />)
    expect(screen.getByText(/Você lançou R\$\s*42,50 em 10\/12: Padaria/)).toBeTruthy()
    expect(screen.getByText(/O banco trouxe R\$\s*42,50 em 12\/12: PADARIA CENTRAL/)).toBeTruthy()
    expect(screen.getByText(/2 dias de diferença · mesma conta/)).toBeTruthy()
  })

  it('"É o mesmo" primeiro mostra a prévia, sem juntar; só "Juntar os dois" junta', async () => {
    const acoes = acoesFalsas()
    render(<CardParesDuplicados pares={[par]} acoes={acoes} />)
    await userEvent.click(screen.getByRole('button', { name: 'É o mesmo' }))
    expect(await screen.findByText(/fica com a categoria e a observação que você escolheu/)).toBeTruthy()
    expect(acoes.previa).toHaveBeenCalledWith({ manualId: 'm1', bancoId: 'b1' })
    expect(acoes.consolidar).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Juntar os dois' }))
    await waitFor(() => expect(acoes.consolidar).toHaveBeenCalledWith({ manualId: 'm1', bancoId: 'b1' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })

  it('"Voltar" desiste sem juntar', async () => {
    const acoes = acoesFalsas()
    render(<CardParesDuplicados pares={[par]} acoes={acoes} />)
    await userEvent.click(screen.getByRole('button', { name: 'É o mesmo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('button', { name: 'É o mesmo' })).toBeTruthy()
    expect(acoes.consolidar).not.toHaveBeenCalled()
  })

  it('"São dois" guarda a recusa daquele par', async () => {
    const acoes = acoesFalsas()
    render(<CardParesDuplicados pares={[par]} acoes={acoes} />)
    await userEvent.click(screen.getByRole('button', { name: 'São dois' }))
    await waitFor(() => expect(acoes.recusar).toHaveBeenCalledWith({ manualId: 'm1', bancoId: 'b1' }))
    expect(acoes.consolidar).not.toHaveBeenCalled()
  })

  it('conflito conhecido: explica e não oferece "É o mesmo" (só "São dois")', () => {
    const comConflito: ParSuspeito = { ...par, candidatos: [{ ...candidato, conflitos: ['divisao'] }] }
    render(<CardParesDuplicados pares={[comConflito]} acoes={acoesFalsas()} />)
    expect(screen.getByText(/dividido em categorias/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'É o mesmo' })).toBeNull()
    expect(screen.getByRole('button', { name: 'São dois' })).toBeTruthy()
  })

  it('erro da prévia aparece em português e nada é juntado', async () => {
    const acoes = acoesFalsas({ previa: vi.fn().mockResolvedValue({ ok: false, erro: 'Um lançamento é do seu espaço Meu e o outro é da Família.' }) } as Partial<AcoesConciliacao>)
    render(<CardParesDuplicados pares={[par]} acoes={acoes} />)
    await userEvent.click(screen.getByRole('button', { name: 'É o mesmo' }))
    expect((await screen.findByRole('alert')).textContent).toContain('espaço Meu')
    expect(acoes.consolidar).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Juntar os dois' })).toBeNull()
  })

  it('vários candidatos: avisa para escolher e cada um tem os seus botões', () => {
    const dois: ParSuspeito = { ...par, ambiguo: true, candidatos: [candidato, { ...candidato, id: 'b2', descricao: 'PADARIA 2', mesmaConta: false }] }
    render(<CardParesDuplicados pares={[dois]} acoes={acoesFalsas()} />)
    expect(screen.getByText(/mais de um parecido/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'É o mesmo' })).toHaveLength(2)
  })
})
