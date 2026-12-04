import { describe, expect, it } from 'vitest'
import { conferirKm, kmAtual, registrosDeKm, type RegistroKm } from './km'

const r = (id: string, data: string, km: number, origem: RegistroKm['origem'] = 'leitura'): RegistroKm => ({ id, origem, data, km })

describe('kmAtual', () => {
  it('sem registro, é nulo', () => expect(kmAtual([])).toBeNull())
  it('é o maior km entre leituras e abastecimentos', () => {
    const regs = registrosDeKm([{ id: 'l1', data: '2026-11-01', km: 45000 }], [{ id: 'a1', data: '2026-11-10', quantidade: 30, km: 45400, tanqueCheio: true }])
    expect(kmAtual(regs)).toEqual({ km: 45400, data: '2026-11-10' })
  })
  it('com o mesmo km em dois dias, vale o mais recente', () => {
    expect(kmAtual([r('1', '2026-11-01', 500), r('2', '2026-11-05', 500)])).toEqual({ km: 500, data: '2026-11-05' })
  })
})

describe('conferirKm', () => {
  const regs = [r('1', '2026-11-01', 45000), r('2', '2026-11-10', 45400, 'abastecimento')]
  it('aceita um km que cresce com o tempo', () => {
    expect(conferirKm(regs, { data: '2026-11-20', km: 45800 })).toBeNull()
    expect(conferirKm(regs, { data: '2026-11-20', km: 45400 })).toBeNull()
  })
  it('barra km menor que o de um registro anterior, com mensagem e a data', () => {
    const erro = conferirKm(regs, { data: '2026-11-20', km: 45000 })
    expect(erro).toContain('45.400')
    expect(erro).toContain('10/11/2026')
  })
  it('barra km maior que o de um registro posterior (lançamento atrasado)', () => {
    const erro = conferirKm(regs, { data: '2026-11-05', km: 46000 })
    expect(erro).toContain('45.400')
    expect(erro).toContain('já registrado')
  })
  it('aceita lançamento atrasado que cabe entre dois registros', () => {
    expect(conferirKm(regs, { data: '2026-11-05', km: 45200 })).toBeNull()
  })
  it('registros do mesmo dia não se comparam', () => {
    expect(conferirKm(regs, { data: '2026-11-10', km: 45100 })).toBeNull()
  })
  it('ao editar, ignora o próprio registro', () => {
    expect(conferirKm(regs, { data: '2026-11-10', km: 45100, ignorarId: '2' })).toBeNull()
    expect(conferirKm(regs, { data: '2026-11-10', km: 44000, ignorarId: '2' })).toContain('45.000')
  })
  it('sem registros, tudo vale', () => expect(conferirKm([], { data: '2026-11-10', km: 0 })).toBeNull())
})
