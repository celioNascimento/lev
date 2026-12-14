import { describe, expect, it } from 'vitest'
import type { Saude } from '@/lib/financas/saude'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { saudeParaOMuse } from './saude'

const linha = (grupo: string, pct: number, estado: 'ok' | 'perto' | 'estourou', sub?: string) => ({ grupo, ...(sub ? { sub } : {}), teto: 100, gasto: pct, pct, estado })
const saude: Saude = {
  semRenda: false,
  gastoDaRenda: { gasto: 3000, renda: 10000, pct: 30, restante: 7000, projecao: 6000, projecaoPct: 60, situacao: 'tranquilo' },
  reserva: { meses: 4.2, mediaMensal: 5000, mesesUsados: 3, situacao: 'boa' },
  cartao: { fatura: 2500, pctRenda: 25, parcelasFuturas: 900 },
  orcamentos: [linha('Lazer', 120, 'estourou'), linha('Mercado', 90, 'perto'), linha('Casa', 85, 'perto', 'Condomínio'), linha('Saúde', 50, 'ok'), linha('Pets', 40, 'ok'), linha('Roupas', 10, 'ok')],
}

describe('saudeParaOMuse', () => {
  it('entrega percentuais, faixas e contagens, sem renda, saldo, valor investido nem média mensal', () => {
    const r = saudeParaOMuse(saude, { mes: '2026-12', conferirPendentes: 2 })
    expect(r).toMatchObject({ mes: '2026-12', semRenda: false, gastoPct: 30, projecaoPct: 60, ritmo: 'tranquilo', reservaMeses: 4.2, reservaFaixa: 'boa', cartaoPctRenda: 25, cartaoParcelasFuturas: 900, conferirPendentes: 2, orcamentosPerto: 2, orcamentosEstourados: 1 })
    const json = JSON.stringify(r)
    for (const proibido of ['10000', '5000', 'renda"', 'investido', 'mediaMensal', 'restante']) expect(json).not.toContain(proibido)
  })
  it('só as chaves da lista branca saem', () => {
    const r = saudeParaOMuse(saude, { mes: '2026-12', conferirPendentes: 0 })
    expect(Object.keys(r).sort()).toEqual([...CAMPOS_DO_MUSE.saude, 'orcamentosEmAlerta'].sort())
    for (const o of r.orcamentosEmAlerta as object[]) expect(Object.keys(o).sort()).toEqual([...CAMPOS_DO_MUSE['saude-orcamentos']].sort())
  })
  it('mostra os 5 tetos mais usados, na ordem que veio, com sub nula na categoria', () => {
    const r = saudeParaOMuse(saude, { mes: '2026-12', conferirPendentes: 0 })
    const o = r.orcamentosEmAlerta as { grupo: string; sub: string | null; percentualUsado: number }[]
    expect(o.map((x) => x.grupo)).toEqual(['Lazer', 'Mercado', 'Casa', 'Saúde', 'Pets'])
    expect(o[0].sub).toBeNull()
    expect(o[2].sub).toBe('Condomínio')
  })
  it('sem renda, reserva ou cartão, os campos viram nulos (nunca zero inventado)', () => {
    const r = saudeParaOMuse({ semRenda: true, gastoDaRenda: null, reserva: null, cartao: null, orcamentos: [] }, { mes: '2026-12', conferirPendentes: 0 })
    expect(r).toMatchObject({ semRenda: true, gastoPct: null, projecaoPct: null, ritmo: null, reservaMeses: null, reservaFaixa: null, cartaoPctRenda: null, cartaoParcelasFuturas: null, orcamentosPerto: 0, orcamentosEstourados: 0, orcamentosEmAlerta: [] })
  })
})
