import { describe, expect, it } from 'vitest'
import { atalhosDeData, avisoDeParcelas, dataCompleta, dataCurta, diaDaSemana, diaExiste, erroDaOcultacao, nomeDoMembro, primeiroDia, resumoOcultacao, somarDias, somarMeses, ultimoDia } from './ocultar'

const HOJE = '2026-12-03'
const GI = { id: 'u-gi', nome: 'Giselle' }
const PE = { id: 'u-pe', nome: 'Pedro' }
const ANA = { id: 'u-ana', nome: 'Ana' }

describe('datas', () => {
  it('diaExiste rejeita o que não está no calendário', () => {
    expect(diaExiste('2026-12-25')).toBe(true)
    expect(diaExiste('2026-02-30')).toBe(false)
    expect(diaExiste('amanhã')).toBe(false)
    expect(diaExiste('')).toBe(false)
  })

  it('somarDias atravessa mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(somarDias(HOJE, 365)).toBe('2027-12-03')
  })

  it('somarMeses mantém o dia e vai ao último dia do mês curto', () => {
    expect(somarMeses('2026-12-03', 1)).toBe('2027-01-03')
    expect(somarMeses('2026-12-03', 3)).toBe('2027-03-03')
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28')
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29')
    expect(somarMeses('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('primeiro e último dia seguem a regra do servidor (amanhã até 1 ano)', () => {
    expect(primeiroDia(HOJE)).toBe('2026-12-04')
    expect(ultimoDia(HOJE)).toBe('2027-12-03')
  })

  it('atalhos ficam sempre dentro do limite', () => {
    const a = atalhosDeData(HOJE)
    expect(a.map((x) => x.rotulo)).toEqual(['1 semana', '1 mês', '3 meses'])
    expect(a.map((x) => x.dia)).toEqual(['2026-12-10', '2027-01-03', '2027-03-03'])
    for (const x of a) expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: x.dia }, HOJE)).toBeNull()
  })

  it('dia da semana e textos de data', () => {
    expect(diaDaSemana('2026-12-20')).toBe('domingo')
    expect(diaDaSemana('2026-12-25')).toBe('sexta-feira')
    expect(diaDaSemana('2026-02-30')).toBe('')
    expect(dataCurta('2026-12-05')).toBe('05/12')
    expect(dataCompleta('2026-12-05')).toBe('05/12/2026')
  })
})

describe('textos', () => {
  it('membro sem nome aparece como "Sem nome ainda"', () => {
    expect(nomeDoMembro({ id: 'x', nome: null })).toBe('Sem nome ainda')
    expect(nomeDoMembro({ id: 'x', nome: '  ' })).toBe('Sem nome ainda')
    expect(nomeDoMembro(GI)).toBe('Giselle')
  })

  it('resumo da ocultação: uma pessoa, várias e casa toda', () => {
    const ms = [GI, PE, ANA]
    expect(resumoOcultacao({ ate: '2026-12-20', casaToda: false, usuarios: ['u-gi'] }, ms)).toBe('Oculta de Giselle até 20/12 (dom.)')
    expect(resumoOcultacao({ ate: '2026-12-20', casaToda: false, usuarios: ['u-gi', 'u-pe'] }, ms)).toBe('Oculta de Giselle e Pedro até 20/12 (dom.)')
    expect(resumoOcultacao({ ate: '2026-12-20', casaToda: false, usuarios: ['u-gi', 'u-pe', 'u-ana'] }, ms)).toBe('Oculta de Giselle, Pedro e Ana até 20/12 (dom.)')
    expect(resumoOcultacao({ ate: '2026-12-20', casaToda: true, usuarios: [] }, ms)).toBe('Oculta da casa toda até 20/12 (dom.)')
  })

  it('quem saiu da casa não quebra o resumo', () => {
    expect(resumoOcultacao({ ate: '2026-12-20', casaToda: false, usuarios: ['u-saiu'] }, [GI])).toBe('Oculta de outra pessoa até 20/12 (dom.)')
  })

  it('aviso de parcelas só em compra parcelada', () => {
    expect(avisoDeParcelas(10)).toBe('Compra parcelada: vale para todas as 10 parcelas, até as que o banco trouxer depois.')
    expect(avisoDeParcelas(null)).toBeNull()
    expect(avisoDeParcelas(1)).toBeNull()
  })
})

describe('erroDaOcultacao', () => {
  it('sem ninguém escolhido', () => {
    expect(erroDaOcultacao({ casaToda: false, usuarios: [], ate: '2026-12-25' }, HOJE)).toMatch(/de quem ocultar/)
  })

  it('data obrigatória e existente', () => {
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '' }, HOJE)).toMatch(/Escolha a data/)
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '2026-02-30' }, HOJE)).toMatch(/Escolha a data/)
  })

  it('hoje e passado não valem; além de 1 ano também não', () => {
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: HOJE }, HOJE)).toMatch(/entre 04\/12\/2026 e 03\/12\/2027/)
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '2026-12-01' }, HOJE)).not.toBeNull()
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '2027-12-04' }, HOJE)).not.toBeNull()
  })

  it('aceita amanhã, 1 ano exato e membro específico', () => {
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '2026-12-04' }, HOJE)).toBeNull()
    expect(erroDaOcultacao({ casaToda: true, usuarios: [], ate: '2027-12-03' }, HOJE)).toBeNull()
    expect(erroDaOcultacao({ casaToda: false, usuarios: ['u-gi'], ate: '2026-12-25' }, HOJE)).toBeNull()
  })
})
