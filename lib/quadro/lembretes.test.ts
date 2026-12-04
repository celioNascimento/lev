import { describe, expect, it } from 'vitest'
import { estadoDoLembrete, podeApagarLembrete, podeCriarLembrete, podeEditarLembrete, podeMarcarLembrete, podeSerDaFamilia, podeVerLembrete, proximaVez, rotuloDoDia, separarLembretes, validarNovoLembrete, type Lembrete } from './lembretes'

const HOJE = '2026-12-04'
const lem = (o: Partial<Lembrete> = {}): Lembrete => ({ id: 'l', responsavelId: 'leo', criadoPor: 'ana', titulo: 'Levar o uniforme', dia: '2026-12-05', ancora: '2026-12-05', hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...o })

describe('validarNovoLembrete', () => {
  it('aceita e limpa; repetição padrão é "nao"', () => {
    expect(validarNovoLembrete({ titulo: '  Levar   o uniforme ', dia: '2026-12-05', hora: '07:30' }, HOJE)).toEqual({ ok: true, valor: { titulo: 'Levar o uniforme', dia: '2026-12-05', hora: '07:30', repete: 'nao', daFamilia: false } })
    expect(validarNovoLembrete({ titulo: 'a', dia: HOJE, repete: 'mensal', daFamilia: true }, HOJE)).toEqual({ ok: true, valor: { titulo: 'a', dia: HOJE, hora: null, repete: 'mensal', daFamilia: true } })
  })
  it('recusa título vazio ou longo, dia inválido ou passado, hora e repetição inválidas', () => {
    expect(validarNovoLembrete({ titulo: ' ', dia: HOJE }, HOJE).ok).toBe(false)
    expect(validarNovoLembrete({ titulo: 'a'.repeat(81), dia: HOJE }, HOJE).ok).toBe(false)
    expect(validarNovoLembrete({ titulo: 'a', dia: '2026-02-30' }, HOJE).ok).toBe(false)
    expect(validarNovoLembrete({ titulo: 'a', dia: '2026-12-03' }, HOJE).ok).toBe(false)
    expect(validarNovoLembrete({ titulo: 'a', dia: HOJE, hora: '25:00' }, HOJE).ok).toBe(false)
    expect(validarNovoLembrete({ titulo: 'a', dia: HOJE, repete: 'diario' }, HOJE).ok).toBe(false)
  })
})

describe('permissões', () => {
  it('criar: adulto para qualquer um, filho só para si, tablet nunca', () => {
    expect(podeCriarLembrete('adulto', 'ana', 'leo')).toBe(true)
    expect(podeCriarLembrete('filho', 'leo', 'leo')).toBe(true)
    expect(podeCriarLembrete('filho', 'leo', 'bia')).toBe(false)
    expect(podeCriarLembrete('quadro', 'tab', 'tab')).toBe(false)
  })
  it('só adulto cria lembrete da família', () => {
    expect(podeSerDaFamilia('adulto')).toBe(true)
    expect(podeSerDaFamilia('filho')).toBe(false)
  })
  it('ver: o da família todos; o pessoal só quem recebeu e quem criou', () => {
    expect(podeVerLembrete(lem({ daFamilia: true }), 'bia')).toBe(true)
    expect(podeVerLembrete(lem(), 'leo')).toBe(true)
    expect(podeVerLembrete(lem(), 'ana')).toBe(true)
    expect(podeVerLembrete(lem(), 'bia')).toBe(false)
    expect(podeVerLembrete(lem(), 'beto')).toBe(false)
  })
  it('editar e apagar: quem criou; adulto nos da família; nunca o tablet', () => {
    expect(podeEditarLembrete(lem(), 'adulto', 'ana')).toBe(true)
    expect(podeEditarLembrete(lem(), 'filho', 'leo')).toBe(false)
    expect(podeEditarLembrete(lem({ criadoPor: 'leo' }), 'filho', 'leo')).toBe(true)
    expect(podeEditarLembrete(lem({ daFamilia: true }), 'adulto', 'beto')).toBe(true)
    expect(podeEditarLembrete(lem(), 'adulto', 'beto')).toBe(false)
    expect(podeEditarLembrete(lem({ feitoEm: 'x' }), 'adulto', 'ana')).toBe(false)
    expect(podeEditarLembrete(lem({ daFamilia: true }), 'quadro', 'tab')).toBe(false)
    expect(podeApagarLembrete(lem({ feitoEm: 'x' }), 'adulto', 'ana')).toBe(true)
    expect(podeApagarLembrete(lem(), 'filho', 'leo')).toBe(false)
    expect(podeApagarLembrete(lem({ daFamilia: true }), 'quadro', 'tab')).toBe(false)
  })
  it('marcar: só quem recebeu', () => {
    expect(podeMarcarLembrete(lem(), 'filho', 'leo')).toBe(true)
    expect(podeMarcarLembrete(lem(), 'adulto', 'ana')).toBe(false)
    expect(podeMarcarLembrete(lem({ responsavelId: 'tab' }), 'quadro', 'tab')).toBe(false)
  })
})

describe('proximaVez', () => {
  it('não repete: sem próxima vez', () => expect(proximaVez(lem(), HOJE)).toBeNull())
  it('semanal: +7 dias', () => expect(proximaVez(lem({ repete: 'semanal', dia: '2026-12-07', ancora: '2026-12-07' }), HOJE)).toBe('2026-12-14'))
  it('marcado com atraso: pula para a vez que ainda não passou', () => {
    expect(proximaVez(lem({ repete: 'semanal', dia: '2026-11-02', ancora: '2026-11-02' }), HOJE)).toBe('2026-12-07')
  })
  it('marcado no próprio dia ou antes: a vez seguinte, não a mesma', () => {
    expect(proximaVez(lem({ repete: 'semanal', dia: HOJE, ancora: '2026-11-27' }), HOJE)).toBe('2026-12-11')
    expect(proximaVez(lem({ repete: 'semanal', dia: '2026-12-10', ancora: '2026-12-10' }), HOJE)).toBe('2026-12-17')
  })
  it('mensal no dia 31 não escorrega: usa o dia original', () => {
    expect(proximaVez(lem({ repete: 'mensal', dia: '2026-01-31', ancora: '2026-01-31' }), '2026-01-31')).toBe('2026-02-28')
    expect(proximaVez(lem({ repete: 'mensal', dia: '2026-02-28', ancora: '2026-01-31' }), '2026-02-28')).toBe('2026-03-31')
  })
  it('quinzenal e anual', () => {
    expect(proximaVez(lem({ repete: 'quinzenal', dia: '2026-12-10', ancora: '2026-12-10' }), HOJE)).toBe('2026-12-24')
    expect(proximaVez(lem({ repete: 'anual', dia: '2026-12-05', ancora: '2026-12-05' }), HOJE)).toBe('2027-12-05')
  })
})

describe('estado, rótulo e separação', () => {
  it('estado', () => {
    expect(estadoDoLembrete(lem(), HOJE)).toBe('a_fazer')
    expect(estadoDoLembrete(lem({ dia: HOJE }), HOJE)).toBe('a_fazer')
    expect(estadoDoLembrete(lem({ dia: '2026-12-03' }), HOJE)).toBe('atrasado')
    expect(estadoDoLembrete(lem({ feitoEm: 'x' }), HOJE)).toBe('feito')
  })
  it('rótulo do dia', () => {
    expect(rotuloDoDia(HOJE, HOJE)).toBe('Hoje')
    expect(rotuloDoDia('2026-12-05', HOJE)).toBe('Amanhã')
    expect(rotuloDoDia('2026-12-03', HOJE)).toBe('Atrasado há 1 dia')
    expect(rotuloDoDia('2026-12-01', HOJE)).toBe('Atrasado há 3 dias')
    expect(rotuloDoDia('2026-12-12', HOJE)).toBe('12/12')
  })
  it('separa o que falta e o que foi feito há pouco, ordenados', () => {
    const r = separarLembretes(
      [
        lem({ id: 'a', dia: '2026-12-12' }),
        lem({ id: 'b', dia: '2026-12-01' }),
        lem({ id: 'c', dia: '2026-12-12', hora: '08:00' }),
        lem({ id: 'd', feitoEm: '2026-12-03T10:00:00Z' }),
        lem({ id: 'e', feitoEm: '2026-11-01T10:00:00Z' }),
      ],
      HOJE,
    )
    expect(r.aFazer.map((l) => l.id)).toEqual(['b', 'a', 'c'])
    expect(r.feitos.map((l) => l.id)).toEqual(['d'])
  })
})
