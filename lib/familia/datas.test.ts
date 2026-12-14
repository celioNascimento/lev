import { describe, expect, it } from 'vitest'
import {
  aniversariosParaAvisar,
  anosNaProxima,
  avisarCasamento,
  avisoDoAniversario,
  descreverData,
  diasAte,
  ehBissexto,
  idadeHoje,
  proximaOcorrencia,
  rotuloDaData,
  validarData,
  type AniversarioDeMembro,
} from './datas'

const HOJE = '2026-12-04'

describe('validarData', () => {
  it('aceita dia e mês sem ano', () => {
    expect(validarData({ dia: 12, mes: 3 }, HOJE)).toEqual({ ok: true, data: { dia: 12, mes: 3, ano: null } })
    expect(validarData({ dia: '12', mes: '3', ano: '' }, HOJE)).toEqual({ ok: true, data: { dia: 12, mes: 3, ano: null } })
    expect(validarData({ dia: 12, mes: 3, ano: null }, HOJE)).toEqual({ ok: true, data: { dia: 12, mes: 3, ano: null } })
  })

  it('aceita o ano quando informado', () => {
    expect(validarData({ dia: 12, mes: 3, ano: 2018 }, HOJE)).toEqual({ ok: true, data: { dia: 12, mes: 3, ano: 2018 } })
    expect(validarData({ dia: '4', mes: '12', ano: '2026' }, HOJE)).toEqual({ ok: true, data: { dia: 4, mes: 12, ano: 2026 } })
  })

  it('recusa mês e dia que não existem', () => {
    expect(validarData({ dia: 10, mes: 0 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 10, mes: 13 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 31, mes: 4 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 0, mes: 4 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 32, mes: 1 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 'abc', mes: 1 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 1.5, mes: 1 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: undefined, mes: 1 }, HOJE).ok).toBe(false)
  })

  it('29/02 só existe sem ano ou em ano bissexto', () => {
    expect(validarData({ dia: 29, mes: 2 }, HOJE).ok).toBe(true)
    expect(validarData({ dia: 29, mes: 2, ano: 2020 }, HOJE).ok).toBe(true)
    expect(validarData({ dia: 29, mes: 2, ano: 2000 }, HOJE).ok).toBe(true)
    expect(validarData({ dia: 29, mes: 2, ano: 2019 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 29, mes: 2, ano: 1900 }, HOJE).ok).toBe(false)
  })

  it('recusa ano antes de 1900, torto ou no futuro', () => {
    expect(validarData({ dia: 1, mes: 1, ano: 1899 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 1, mes: 1, ano: 'abcd' }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 1, mes: 1, ano: 20 }, HOJE).ok).toBe(false)
    expect(validarData({ dia: 5, mes: 12, ano: 2026 }, HOJE)).toEqual({ ok: false, erro: 'Essa data ainda não chegou.' })
    expect(validarData({ dia: 1, mes: 1, ano: 2027 }, HOJE).ok).toBe(false)
  })

  it('o dia de hoje ainda vale', () => {
    expect(validarData({ dia: 4, mes: 12, ano: 2026 }, HOJE).ok).toBe(true)
  })
})

describe('proximaOcorrencia e diasAte', () => {
  it('aniversário hoje é hoje', () => {
    expect(proximaOcorrencia({ dia: 4, mes: 12, ano: null }, HOJE)).toBe('2026-12-04')
    expect(diasAte({ dia: 4, mes: 12, ano: null }, HOJE)).toBe(0)
  })

  it('já passou neste ano: vai para o ano que vem', () => {
    expect(proximaOcorrencia({ dia: 3, mes: 12, ano: 1990 }, HOJE)).toBe('2027-12-03')
    expect(diasAte({ dia: 3, mes: 12, ano: null }, HOJE)).toBe(364)
  })

  it('ainda vem neste ano', () => {
    expect(proximaOcorrencia({ dia: 25, mes: 12, ano: null }, HOJE)).toBe('2026-12-25')
    expect(diasAte({ dia: 11, mes: 12, ano: null }, HOJE)).toBe(7)
  })

  it('vira o ano: 02/01 a partir de 30/12', () => {
    expect(proximaOcorrencia({ dia: 2, mes: 1, ano: null }, '2026-12-30')).toBe('2027-01-02')
    expect(diasAte({ dia: 2, mes: 1, ano: null }, '2026-12-30')).toBe(3)
  })

  it('29/02 cai em 28/02 em ano não bissexto e em 29/02 em ano bissexto', () => {
    const d = { dia: 29, mes: 2, ano: 2016 }
    expect(proximaOcorrencia(d, '2026-12-04')).toBe('2027-02-28')
    expect(proximaOcorrencia(d, '2027-03-01')).toBe('2028-02-29')
    expect(proximaOcorrencia(d, '2028-02-29')).toBe('2028-02-29')
    expect(proximaOcorrencia(d, '2025-01-10')).toBe('2025-02-28')
  })

  it('a contagem de dias atravessa fevereiro bissexto', () => {
    expect(diasAte({ dia: 1, mes: 3, ano: null }, '2028-02-27')).toBe(3)
    expect(diasAte({ dia: 1, mes: 3, ano: null }, '2027-02-27')).toBe(2)
  })
})

describe('idade', () => {
  it('idadeHoje conta os anos completos', () => {
    expect(idadeHoje({ dia: 12, mes: 3, ano: 2018 }, HOJE)).toBe(8)
    expect(idadeHoje({ dia: 4, mes: 12, ano: 2018 }, HOJE)).toBe(8)
    expect(idadeHoje({ dia: 5, mes: 12, ano: 2018 }, HOJE)).toBe(7)
  })

  it('sem ano não há idade', () => {
    expect(idadeHoje({ dia: 12, mes: 3, ano: null }, HOJE)).toBeNull()
    expect(anosNaProxima({ dia: 12, mes: 3, ano: null }, HOJE)).toBeNull()
  })

  it('anosNaProxima: quantos anos faz no próximo aniversário', () => {
    expect(anosNaProxima({ dia: 12, mes: 3, ano: 2018 }, HOJE)).toBe(9)
    expect(anosNaProxima({ dia: 4, mes: 12, ano: 2018 }, HOJE)).toBe(8)
    expect(anosNaProxima({ dia: 25, mes: 12, ano: 2008 }, HOJE)).toBe(18)
  })

  it('29/02 sem ano completo: idade em 28/02 de ano não bissexto', () => {
    expect(idadeHoje({ dia: 29, mes: 2, ano: 2016 }, '2027-02-27')).toBe(10)
    expect(idadeHoje({ dia: 29, mes: 2, ano: 2016 }, '2027-02-28')).toBe(11)
  })
})

describe('bissexto e rótulo', () => {
  it('ehBissexto', () => {
    expect(ehBissexto(2024)).toBe(true)
    expect(ehBissexto(1900)).toBe(false)
    expect(ehBissexto(2000)).toBe(true)
    expect(ehBissexto(2026)).toBe(false)
  })

  it('rotuloDaData nunca mostra o ano', () => {
    expect(rotuloDaData({ dia: 12, mes: 3, ano: 2018 })).toBe('12 de março')
    expect(rotuloDaData({ dia: 1, mes: 12, ano: null })).toBe('1 de dezembro')
  })
})

const membro = (userId: string, nome: string, papel: 'adulto' | 'filho', dia: number, mes: number, ano: number | null = null): AniversarioDeMembro => ({ userId, nome, papel, data: { dia, mes, ano } })

describe('aniversariosParaAvisar', () => {
  const familia = [membro('celio', 'Célio', 'adulto', 20, 6), membro('giselle', 'Giselle', 'adulto', 10, 12), membro('leo', 'Léo', 'filho', 4, 12, 2018), membro('ana', 'Ana', 'filho', 10, 12, 2015)]

  it('quem lê nunca recebe o aviso do próprio aniversário', () => {
    const itens = aniversariosParaAvisar(familia, 'giselle', HOJE)
    expect(itens.map((i) => i.userId)).not.toContain('giselle')
    expect(itens).toHaveLength(3)
  })

  it('ordena do mais próximo e desempata pelo nome', () => {
    const itens = aniversariosParaAvisar(familia, 'celio', HOJE)
    expect(itens.map((i) => [i.nome, i.faltam])).toEqual([
      ['Léo', 0],
      ['Ana', 6],
      ['Giselle', 6],
    ])
  })

  it('traz o dia da próxima ocorrência', () => {
    const [primeiro] = aniversariosParaAvisar(familia, 'celio', HOJE)
    expect(primeiro.dia).toBe('2026-12-04')
  })
})

describe('avisoDoAniversario', () => {
  it('no dia: todos recebem', () => {
    expect(avisoDoAniversario(0, 'adulto')).toBe('no_dia')
    expect(avisoDoAniversario(0, 'filho')).toBe('no_dia')
    expect(avisoDoAniversario(0, 'quadro')).toBe('no_dia')
  })

  it('até 7 dias antes: só adulto, com o lembrete de presente', () => {
    expect(avisoDoAniversario(7, 'adulto')).toBe('presente')
    expect(avisoDoAniversario(1, 'adulto')).toBe('presente')
    expect(avisoDoAniversario(3, 'filho')).toBeNull()
    expect(avisoDoAniversario(3, 'quadro')).toBeNull()
  })

  it('mais longe que 7 dias: ninguém', () => {
    expect(avisoDoAniversario(8, 'adulto')).toBeNull()
    expect(avisoDoAniversario(300, 'adulto')).toBeNull()
  })
})

describe('descreverData', () => {
  it('mostra o dia e mês, e a idade quando há ano', () => {
    expect(descreverData({ dia: 12, mes: 3, ano: 2018 }, HOJE)).toBe('12 de março · 8 anos')
    expect(descreverData({ dia: 4, mes: 12, ano: 2025 }, HOJE)).toBe('4 de dezembro · 1 ano')
    expect(descreverData({ dia: 12, mes: 3, ano: null }, HOJE)).toBe('12 de março')
    expect(descreverData({ dia: 12, mes: 3, ano: 2018 }, null)).toBe('12 de março')
  })
})

describe('avisarCasamento', () => {
  it('avisa no dia, nos 7 dias antes e aos 14 e 30 dias', () => {
    for (const f of [0, 1, 7, 14, 30]) expect(avisarCasamento(f)).toBe(true)
  })
  it('não avisa nos outros dias', () => {
    for (const f of [8, 13, 15, 29, 31, 365, -1]) expect(avisarCasamento(f)).toBe(false)
  })
})
