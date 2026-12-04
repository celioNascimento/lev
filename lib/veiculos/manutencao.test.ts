import { describe, expect, it } from 'vitest'
import { agruparServicos, contarAtencao, diasEntre, planosComStatus, somarMeses, statusDoPlano, sugestoesDoTipo, textoDoStatus, ultimoServicoPorPlano, type ItemFeito, type Plano } from './manutencao'

const oleo: Plano = { id: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }
const bateria: Plano = { id: 'p2', nome: 'Bateria', aCadaKm: null, aCadaMeses: 36 }
const feito = (o: Partial<ItemFeito>): ItemFeito => ({ id: 'i', servicoId: 's', planoId: 'p1', descricao: 'Óleo e filtro', data: '2026-01-10', km: 40000, gastoId: null, ...o })

describe('datas', () => {
  it('soma meses sem pular o mês curto', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28')
    expect(somarMeses('2026-11-15', 3)).toBe('2027-02-15')
    expect(somarMeses('2024-02-29', 12)).toBe('2025-02-28')
  })
  it('dias entre duas datas', () => expect(diasEntre('2026-12-01', '2026-12-31')).toBe(30))
})

describe('statusDoPlano', () => {
  const base = { plano: oleo, tipo: 'carro' as const, hoje: '2026-06-10' }
  it('sem serviço registrado: sem registro', () => {
    expect(statusDoPlano({ ...base, ultimo: null, kmAtual: 45000 }).estado).toBe('sem_registro')
  })
  it('em dia quando falta bastante km e tempo', () => {
    const s = statusDoPlano({ ...base, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: 42000 })
    expect(s).toMatchObject({ estado: 'em_dia', kmFaltam: 8000 })
  })
  it('perto: faltam até 1.000 km no carro (500 na moto)', () => {
    expect(statusDoPlano({ ...base, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: 49200 }).estado).toBe('perto')
    expect(statusDoPlano({ ...base, tipo: 'moto', plano: { ...oleo, aCadaKm: 4000 }, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: 43200 }).estado).toBe('em_dia')
    expect(statusDoPlano({ ...base, tipo: 'moto', plano: { ...oleo, aCadaKm: 4000 }, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: 43700 }).estado).toBe('perto')
  })
  it('atrasada por km, mesmo com a data em dia (o que vier primeiro)', () => {
    const s = statusDoPlano({ ...base, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: 50500 })
    expect(s).toMatchObject({ estado: 'atrasada', kmFaltam: -500, motivo: 'km' })
  })
  it('atrasada por data, mesmo com pouco km rodado', () => {
    const s = statusDoPlano({ ...base, hoje: '2027-02-01', ultimo: { data: '2026-01-10', km: 40000 }, kmAtual: 41000 })
    expect(s).toMatchObject({ estado: 'atrasada', motivo: 'data' })
    expect(s.diasFaltam).toBeLessThan(0)
  })
  it('perto por data: faltam até 30 dias', () => {
    expect(statusDoPlano({ ...base, hoje: '2026-12-20', ultimo: { data: '2026-01-10', km: 40000 }, kmAtual: 41000 }).estado).toBe('perto')
  })
  it('plano só por data ignora o km; sem km atual o km é ignorado', () => {
    expect(statusDoPlano({ ...base, plano: bateria, ultimo: { data: '2025-01-01', km: 1 }, kmAtual: 999999 }).estado).toBe('em_dia')
    expect(statusDoPlano({ ...base, ultimo: { data: '2026-05-10', km: 40000 }, kmAtual: null })).toMatchObject({ estado: 'em_dia', kmFaltam: null })
  })
})

describe('textoDoStatus', () => {
  it('fala em português simples', () => {
    expect(textoDoStatus({ estado: 'perto', kmFaltam: 800, diasFaltam: 200, motivo: 'km' })).toBe('Faltam 800 km')
    expect(textoDoStatus({ estado: 'atrasada', kmFaltam: -1200, diasFaltam: null, motivo: 'km' })).toBe('Passou 1.200 km')
    expect(textoDoStatus({ estado: 'atrasada', kmFaltam: null, diasFaltam: -3, motivo: 'data' })).toBe('Venceu há 3 dias')
    expect(textoDoStatus({ estado: 'sem_registro', kmFaltam: null, diasFaltam: null, motivo: null })).toBe('Sem registro')
  })
})

describe('planosComStatus', () => {
  it('ordena do mais urgente ao menos e conta os que pedem atenção', () => {
    const itens = [feito({ data: '2026-05-10', km: 40000 }), feito({ id: 'b', planoId: 'p2', descricao: 'Bateria', data: '2026-05-01', km: 39000 })]
    const lista = planosComStatus([bateria, oleo], itens, 50500, '2026-06-10', 'carro')
    expect(lista.map((l) => l.plano.id)).toEqual(['p1', 'p2'])
    expect(contarAtencao(lista)).toBe(1)
  })
  it('o último serviço de cada plano é o mais recente', () => {
    const m = ultimoServicoPorPlano([feito({ data: '2025-01-01', km: 30000 }), feito({ id: 'x', data: '2026-01-10', km: 40000 }), feito({ id: 'y', planoId: null })])
    expect(m.get('p1')).toEqual({ data: '2026-01-10', km: 40000 })
    expect(m.size).toBe(1)
  })
})

describe('agruparServicos', () => {
  it('junta os itens do mesmo serviço, do mais novo para o mais antigo', () => {
    const s = agruparServicos([
      feito({ id: '1', servicoId: 'a', data: '2026-01-10' }),
      feito({ id: '2', servicoId: 'a', planoId: 'p3', descricao: 'Pneus', data: '2026-01-10' }),
      feito({ id: '3', servicoId: 'b', data: '2026-03-01', km: 42000 }),
    ])
    expect(s.map((x) => x.servicoId)).toEqual(['b', 'a'])
    expect(s[1].itens).toHaveLength(2)
  })
})

describe('sugestões', () => {
  it('carro e moto têm listas próprias', () => {
    expect(sugestoesDoTipo('carro').some((s) => s.nome === 'Correia dentada')).toBe(true)
    expect(sugestoesDoTipo('moto').some((s) => s.nome === 'Corrente e relação')).toBe(true)
    for (const s of [...sugestoesDoTipo('carro'), ...sugestoesDoTipo('moto')]) expect(s.aCadaKm !== null || s.aCadaMeses !== null).toBe(true)
  })
})
