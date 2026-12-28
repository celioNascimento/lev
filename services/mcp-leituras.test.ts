import { describe, expect, it, vi } from 'vitest'
import { FERRAMENTAS } from '@/lib/mcp/ferramentas'
import { ErroDeUso, LEITURAS_PRONTAS, LEITORES } from './mcp-leituras'

// Os leitores leem o banco; aqui só a parte que decide antes de ler (entrada inválida não chega ao banco).
const admin = { from: vi.fn(() => { throw new Error('não deveria ler o banco') }) } as never
const ctx = { userId: 'u', casaId: 'c' }
const HOJE = '2026-12-28'

describe('leituras do conector', () => {
  it('leituras = todas as leituras do catálogo, menos as que olham os pedidos (ficam em mcp-pedidos)', () => {
    const leituras = FERRAMENTAS.filter((f) => f.tipo === 'leitura').map((f) => f.nome)
    expect([...LEITURAS_PRONTAS].sort()).toEqual(leituras.filter((n) => n !== 'ver_pedido' && n !== 'ver_compromissos_criados_pelo_claude').sort())
  })
  it('mês fora do formato vira erro de uso, sem ler o banco', async () => {
    for (const nome of ['ver_resumo_do_mes', 'ver_contas_a_pagar', 'ver_orcamentos', 'ver_gastos_por_categoria']) {
      await expect(LEITORES[nome](admin, ctx, { mes: '2026-13' }, HOJE)).rejects.toBeInstanceOf(ErroDeUso)
    }
  })
  it('dias e meses fora do limite viram erro de uso', async () => {
    await expect(LEITORES.ver_agenda(admin, ctx, { dias: 40 }, HOJE)).rejects.toBeInstanceOf(ErroDeUso)
    await expect(LEITORES.ver_previsao(admin, ctx, { meses: 0 }, HOJE)).rejects.toBeInstanceOf(ErroDeUso)
  })
  it('cabe no orçamento: valor com 3 casas, zero, categoria vazia e mês longe demais são recusados', async () => {
    await expect(LEITORES.ver_se_cabe_no_orcamento(admin, ctx, { categoria: 'Lazer', valor: 42.999 }, HOJE)).rejects.toThrow('2 casas')
    await expect(LEITORES.ver_se_cabe_no_orcamento(admin, ctx, { categoria: 'Lazer', valor: 0 }, HOJE)).rejects.toBeInstanceOf(ErroDeUso)
    await expect(LEITORES.ver_se_cabe_no_orcamento(admin, ctx, { categoria: '  ', valor: 10 }, HOJE)).rejects.toThrow('categoria')
    await expect(LEITORES.ver_se_cabe_no_orcamento(admin, ctx, { categoria: 'Lazer', valor: 10, mes: '2028-01' }, HOJE)).rejects.toThrow('12 meses')
  })
})
