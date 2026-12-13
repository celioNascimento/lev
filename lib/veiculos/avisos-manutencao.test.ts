import { describe, expect, it } from 'vitest'
import { avisoDeCnh, avisoDeManutencao, ehAvisoSeparadoDeCnh, ehAvisoSeparadoDeManutencao, eventosDeCnh, eventosDeManutencao, type VeiculoParaAvisar } from './avisos-manutencao'

// Dados inventados.
const HOJE = '2026-12-13'
const veic = (o: Partial<VeiculoParaAvisar> = {}): VeiculoParaAvisar => ({
  id: 'car1', apelido: 'Gol', tipo: 'carro', arquivado: false, kmAtual: { km: 49000, data: '2026-12-10' },
  planos: [{ planoId: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12, ultimo: { data: '2026-06-01', km: 41000 } }], ...o,
})

describe('eventosDeCnh', () => {
  const dia = (n: number) => new Date(Date.UTC(2026, 11, 13 + n)).toISOString().slice(0, 10)
  it.each([[90, 'noventa'], [30, 'trinta'], [7, 'sete'], [1, 'vespera'], [0, 'dia'], [-1, 'vencido']] as const)('avisa com %s dias', (n, marco) => {
    const [ev] = eventosDeCnh([{ id: 'c1', venceEm: dia(n), contaId: null }], HOJE)
    expect(ev.marco).toBe(marco)
    expect(ev.chave).toBe(`cnh:c1:${dia(n)}:${marco}`)
  })
  it('não avisa fora dos marcos nem com conta ligada', () => {
    expect(eventosDeCnh([{ id: 'c1', venceEm: dia(45), contaId: null }, { id: 'c2', venceEm: dia(7), contaId: 'conta' }], HOJE)).toEqual([])
  })
  it('antecedência vai para o resumo; véspera, dia e vencida em aviso próprio', () => {
    expect(ehAvisoSeparadoDeCnh('noventa')).toBe(false)
    expect(ehAvisoSeparadoDeCnh('sete')).toBe(false)
    expect(ehAvisoSeparadoDeCnh('vencido')).toBe(true)
    const [ev] = eventosDeCnh([{ id: 'c1', venceEm: dia(1), contaId: null }], HOJE)
    expect(avisoDeCnh(ev)).toMatchObject({ titulo: 'CNH vence amanhã', corpo: 'Sua CNH vence amanhã', url: '/veiculos' })
  })
})

describe('eventosDeManutencao', () => {
  it('item em dia não avisa', () => {
    expect(eventosDeManutencao(veic(), HOJE)).toEqual([])
  })
  it('km perto: avisa "perto" com os km que faltam', () => {
    const v = veic({ kmAtual: { km: 50500, data: '2026-12-12' } })
    const [ev] = eventosDeManutencao(v, HOJE, { soKm: true })
    expect(ev.fase).toBe('perto')
    expect(ev.texto).toBe('Óleo e filtro · Gol: faltam 500 km')
  })
  it('km passou: avisa "atrasada" com os km que passaram', () => {
    const v = veic({ kmAtual: { km: 51300, data: '2026-12-12' } })
    const [ev] = eventosDeManutencao(v, HOJE, { soKm: true })
    expect(ev.fase).toBe('atrasada')
    expect(ev.texto).toBe('Óleo e filtro · Gol: passou 300 km')
    expect(ehAvisoSeparadoDeManutencao(ev.fase)).toBe(true)
    expect(avisoDeManutencao(ev).url).toBe('/veiculos/car1')
  })
  it('a chave muda quando um novo serviço é registrado (novo ciclo)', () => {
    const v = veic({ kmAtual: { km: 51300, data: '2026-12-12' } })
    const novo = veic({ kmAtual: { km: 51300, data: '2026-12-12' }, planos: [{ ...v.planos[0], ultimo: { data: '2026-12-12', km: 51300 } }] })
    expect(eventosDeManutencao(novo, HOJE, { soKm: true })).toEqual([])
    expect(eventosDeManutencao(v, HOJE, { soKm: true })[0].chave).toBe('manut:p1:2026-06-01:41000:atrasada')
  })
  it('soKm ignora a data', () => {
    const v = veic({ planos: [{ planoId: 'p2', nome: 'Bateria', aCadaKm: null, aCadaMeses: 12, ultimo: { data: '2025-12-12', km: 30000 } }] })
    expect(eventosDeManutencao(v, HOJE, { soKm: true })).toEqual([])
  })
  it('por data: 7 dias, véspera e dia; "perto" só reservado no dia do lembrete', () => {
    const plano = (data: string) => veic({ planos: [{ planoId: 'p3', nome: 'Bateria', aCadaKm: null, aCadaMeses: 12, ultimo: { data, km: 30000 } }] })
    const sete = eventosDeManutencao(plano('2025-12-20'), HOJE)
    expect(sete.map((e) => [e.fase, e.silencioso])).toEqual([['sete', false], ['perto', true]])
    expect(sete[0].texto).toBe('Bateria · Gol: vence em 7 dias')
    expect(eventosDeManutencao(plano('2025-12-14'), HOJE)[0].fase).toBe('vespera')
    expect(eventosDeManutencao(plano('2025-12-13'), HOJE)[0].fase).toBe('dia')
  })
  it('por data: 30 dias antes vira "perto" no resumo, e vencida avisa atrasada', () => {
    const plano = (data: string) => veic({ planos: [{ planoId: 'p3', nome: 'Bateria', aCadaKm: null, aCadaMeses: 12, ultimo: { data, km: 30000 } }] })
    const [perto] = eventosDeManutencao(plano('2026-01-12'), HOJE)
    expect(perto).toMatchObject({ fase: 'perto', silencioso: false })
    expect(ehAvisoSeparadoDeManutencao('perto')).toBe(false)
    const [atrasada] = eventosDeManutencao(plano('2025-12-12'), HOJE)
    expect(atrasada).toMatchObject({ fase: 'atrasada', texto: 'Bateria · Gol: venceu há 1 dia' })
  })
  it('item sem registro e veículo arquivado nunca avisam', () => {
    expect(eventosDeManutencao(veic({ planos: [{ planoId: 'p9', nome: 'Pneus', aCadaKm: 40000, aCadaMeses: 60, ultimo: null }] }), HOJE)).toEqual([])
    expect(eventosDeManutencao(veic({ arquivado: true, kmAtual: { km: 60000, data: '2026-12-12' } }), HOJE)).toEqual([])
  })
  it('lembrete de km: 30 dias sem registro, uma vez por último registro', () => {
    const v = veic({ kmAtual: { km: 50000, data: '2026-11-13' } })
    const ev = eventosDeManutencao(v, HOJE).find((e) => e.fase === 'lembrete_km')
    expect(ev).toMatchObject({ chave: 'manut:km:car1:2026-11-13', texto: 'Gol: sem registro de km há 30 dias' })
    expect(eventosDeManutencao(veic({ kmAtual: { km: 50000, data: '2026-11-14' } }), HOJE).some((e) => e.fase === 'lembrete_km')).toBe(false)
    expect(eventosDeManutencao(v, HOJE, { soKm: true }).some((e) => e.fase === 'lembrete_km')).toBe(false)
  })
  it('sem item por km com serviço registrado não lembra do km', () => {
    const v = veic({ kmAtual: { km: 50000, data: '2026-10-01' }, planos: [{ planoId: 'p3', nome: 'Bateria', aCadaKm: null, aCadaMeses: 36, ultimo: { data: '2026-01-01', km: 40000 } }] })
    expect(eventosDeManutencao(v, HOJE)).toEqual([])
  })
})
