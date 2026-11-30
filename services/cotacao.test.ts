import { describe, expect, it, vi } from 'vitest'
import { enderecoPtax, ptaxDolarVenda } from './cotacao'

// Cotações inventadas.
const resp = (venda: number) => ({ value: [{ cotacaoCompra: venda - 0.01, cotacaoVenda: venda, dataHoraCotacao: '2026-11-26 13:06:00.0' }] })
const vazia = { value: [] }

describe('enderecoPtax', () => {
  it('monta a consulta do dia no formato do Olinda (MM-DD-AAAA)', () => {
    const e = enderecoPtax('2026-11-26')
    expect(e).toContain('CotacaoDolarDia(dataCotacao=@dataCotacao)')
    expect(e).toContain("@dataCotacao='11-26-2026'")
    expect(e).toContain('$format=json')
  })
})

describe('ptaxDolarVenda', () => {
  it('devolve a cotação de venda do dia', async () => {
    const buscar = vi.fn(async () => resp(5.95))
    expect(await ptaxDolarVenda('2026-11-26', buscar)).toBe(5.95)
    expect(buscar).toHaveBeenCalledTimes(1)
  })
  it('dia sem cotação (fim de semana): usa o último dia útil anterior', async () => {
    const buscar = vi.fn(async (e: string) => (e.includes("'11-28-2026'") || e.includes("'11-27-2026'") ? vazia : e.includes("'11-26-2026'") ? resp(5.95) : vazia))
    // 28/11/2026 é sábado: tenta 28, 27 (vazio no teste) e chega em 26.
    expect(await ptaxDolarVenda('2026-11-28', buscar)).toBe(5.95)
    expect(buscar).toHaveBeenCalledTimes(3)
  })
  it('sem cotação em nenhum dos últimos dias: null', async () => {
    const buscar = vi.fn(async () => vazia)
    expect(await ptaxDolarVenda('2026-11-28', buscar)).toBeNull()
    expect(buscar).toHaveBeenCalledTimes(6)
  })
  it('resposta fora do formato não vira cotação', async () => {
    expect(await ptaxDolarVenda('2026-11-26', async () => ({ value: [{ cotacaoVenda: 'x' }] }))).toBeNull()
    expect(await ptaxDolarVenda('2026-11-26', async () => ({ value: [{ cotacaoVenda: 0 }] }))).toBeNull()
    expect(await ptaxDolarVenda('2026-11-26', async () => null)).toBeNull()
  })
  it('erro de rede lança (não é guardado como "sem cotação")', async () => {
    await expect(ptaxDolarVenda('2026-11-26', async () => { throw new Error('rede') })).rejects.toThrow('rede')
  })
})
