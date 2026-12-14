import { describe, expect, it } from 'vitest'
import { montarBlocoDoMes, MESES_NO_GRAFICO } from './mes-bloco'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import type { ConfigFatura } from '@/lib/financas/fatura'

const config = { fechamentoDia: 5, vencimentoDia: 12 } as unknown as ConfigFatura

const t = (id: string, valor: number, data: string, extra: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id,
  descricao: id,
  valor,
  tipo: valor < 0 ? 'DEBIT' : 'CREDIT',
  data: `${data}T12:00:00-03:00`,
  categoria: null,
  contaTipo: 'BANK',
  ...extra,
})

const monta = (transacoes: TransacaoBruta[], mes = '2026-12') => montarBlocoDoMes({ transacoes, mes, hoje: `${mes}-14`, config, faturaAberta: null, regras: [] })

describe('montarBlocoDoMes', () => {
  it('sem nenhum movimento, não há bloco', () => {
    expect(monta([])).toBeNull()
  })

  it('entrou, gastou e sobrou batem com o caixa da aba Mês', () => {
    const r = monta([t('salario', 5000, '2026-12-05', { renda: true }), t('mercado', -300, '2026-12-06', { categoria: 'Groceries' }), t('farmacia', -120, '2026-12-07')])
    expect(r).not.toBeNull()
    expect(r!.entrou).toBe(5000)
    expect(r!.gastou).toBe(420)
    expect(r!.sobrou).toBe(4580)
    expect(r!.entrou - r!.gastou).toBeCloseTo(r!.sobrou, 2)
  })

  it('mostra só as 3 maiores categorias, com a porcentagem, e conta as que ficaram de fora', () => {
    const r = monta([
      t('a', -500, '2026-12-02', { categoria: 'Groceries' }),
      t('b', -300, '2026-12-03', { categoria: 'Health' }),
      t('c', -150, '2026-12-04', { categoria: 'Transport' }),
      t('d', -50, '2026-12-05', { categoria: 'Eating out' }),
      t('e', -20, '2026-12-06', { categoria: 'Shopping' }),
    ])
    expect(r!.grupos).toEqual([
      { grupo: 'Mercado', total: 500, pct: 49 },
      { grupo: 'Outros', total: 450, pct: 44 },
      { grupo: 'Comer fora', total: 50, pct: 5 },
    ])
    expect(r!.maisGrupos).toBe(1)
  })

  it('o gráfico traz o sobrou de cada mês, do mais antigo ao atual, a partir do primeiro mês com movimento', () => {
    const r = monta([
      t('s-out', 4000, '2026-10-05', { renda: true }),
      t('g-out', -1000, '2026-10-10'),
      t('s-nov', 4000, '2026-11-05', { renda: true }),
      t('g-nov', -4500, '2026-11-10'),
      t('s-dez', 4000, '2026-12-05', { renda: true }),
    ])
    expect(r!.meses.map((m) => m.mes)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(r!.meses[0].sobrou).toBe(3000)
    expect(r!.meses[1].sobrou).toBe(-500)
    expect(r!.meses.at(-1)!.sobrou).toBe(r!.sobrou)
  })

  it('o gráfico nunca passa de 6 meses', () => {
    const linhas: TransacaoBruta[] = []
    for (const m of ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']) linhas.push(t(`s-${m}`, 1000, `${m}-05`, { renda: true }))
    expect(monta(linhas)!.meses).toHaveLength(MESES_NO_GRAFICO)
  })

  it('com um mês só de movimento, o gráfico fica de fora', () => {
    expect(monta([t('salario', 1000, '2026-12-05', { renda: true })])!.meses).toEqual([])
  })
})
