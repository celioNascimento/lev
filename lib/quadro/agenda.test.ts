import { describe, expect, it } from 'vitest'
import { agruparPorDia, convidaveis, diasDoCompromisso, diferencaDeConvites, horaDoFim, jaPassou, mudouDiaOuHora, ocorrenciasEntre, podeCriarCompromisso, podeEditarCompromisso, resumirRespostas, rotuloDaHora, semOsQueJaPassaram, validarNovoCompromisso, type Compromisso } from './agenda'

const comp = (o: Partial<Compromisso> = {}): Compromisso => ({ id: '1', titulo: 'Jantar', dia: '2026-12-08', horaInicio: null, horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'u', ...o })

describe('validarNovoCompromisso', () => {
  it('aceita o mínimo e limpa os textos', () => {
    expect(validarNovoCompromisso({ titulo: '  Jantar  na vovó ', dia: '2026-12-08' })).toEqual({
      ok: true,
      valor: { titulo: 'Jantar na vovó', dia: '2026-12-08', horaInicio: null, horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true },
    })
  })
  it('exige nome e dia que existe', () => {
    expect(validarNovoCompromisso({ titulo: ' ', dia: '2026-12-08' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-02-30' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a'.repeat(81), dia: '2026-12-08' }).ok).toBe(false)
  })
  it('confere as horas', () => {
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', horaInicio: '25:00' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', horaFim: '10:00' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', horaInicio: '10:00', horaFim: '09:00' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', horaInicio: '10:00', horaFim: '11:30' }).ok).toBe(true)
  })
  it('confere a repetição e a data final', () => {
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', repete: 'diaria' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', repeteAte: '2027-01-01' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', repete: 'semanal', repeteAte: '2026-12-01' }).ok).toBe(false)
    expect(validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', repete: 'semanal', repeteAte: '2027-03-01' }).ok).toBe(true)
  })
  it('só adultos e para quem', () => {
    const r = validarNovoCompromisso({ titulo: 'a', dia: '2026-12-08', soAdultos: true, paraTodos: false })
    expect(r.ok && r.valor).toMatchObject({ soAdultos: true, paraTodos: false })
  })
})

describe('diasDoCompromisso', () => {
  it('compromisso único só aparece se cai na janela', () => {
    expect(diasDoCompromisso(comp(), '2026-12-01', '2026-12-31')).toEqual(['2026-12-08'])
    expect(diasDoCompromisso(comp(), '2026-12-09', '2026-12-31')).toEqual([])
    expect(diasDoCompromisso(comp(), '2026-11-01', '2026-12-07')).toEqual([])
  })
  it('semanal: toda terça, começando antes da janela', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-11-03', repete: 'semanal' }), '2026-12-01', '2026-12-20')).toEqual(['2026-12-01', '2026-12-08', '2026-12-15'])
  })
  it('semanal: janela começa antes do primeiro dia', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-12-08', repete: 'semanal' }), '2026-12-01', '2026-12-22')).toEqual(['2026-12-08', '2026-12-15', '2026-12-22'])
  })
  it('quinzenal', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-12-01', repete: 'quinzenal' }), '2026-12-01', '2027-01-15')).toEqual(['2026-12-01', '2026-12-15', '2026-12-29', '2027-01-12'])
  })
  it('respeita a data final', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-12-01', repete: 'semanal', repeteAte: '2026-12-10' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-08'])
  })
  it('mensal: dia 31 cai no último dia dos meses menores', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-01-31', repete: 'mensal' }), '2026-01-01', '2026-04-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
  })
  it('mensal atravessa o ano', () => {
    expect(diasDoCompromisso(comp({ dia: '2026-11-15', repete: 'mensal' }), '2026-12-01', '2027-02-28')).toEqual(['2026-12-15', '2027-01-15', '2027-02-15'])
  })
  it('anual: 29/02 cai em 28/02 nos anos sem bissexto', () => {
    expect(diasDoCompromisso(comp({ dia: '2024-02-29', repete: 'anual' }), '2024-01-01', '2028-12-31')).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'])
  })
})

describe('ocorrenciasEntre e agruparPorDia', () => {
  it('ordena por dia e hora, com "o dia todo" primeiro, e agrupa', () => {
    const cs = [
      comp({ id: 'a', titulo: 'Dentista', dia: '2026-12-08', horaInicio: '15:00' }),
      comp({ id: 'b', titulo: 'Aniversário', dia: '2026-12-08' }),
      comp({ id: 'c', titulo: 'Futebol', dia: '2026-12-01', repete: 'semanal', horaInicio: '09:00' }),
    ]
    const dias = agruparPorDia(ocorrenciasEntre(cs, '2026-12-01', '2026-12-10'))
    expect(dias.map((d) => [d.dia, d.itens.map((i) => i.compromisso.titulo)])).toEqual([
      ['2026-12-01', ['Futebol']],
      ['2026-12-08', ['Aniversário', 'Futebol', 'Dentista']],
    ])
  })
})

describe('rótulos, convites e papéis', () => {
  it('rotuloDaHora', () => {
    expect(rotuloDaHora({ horaInicio: null, horaFim: null })).toBe('O dia todo')
    expect(rotuloDaHora({ horaInicio: '19:30', horaFim: null })).toBe('19:30')
    expect(rotuloDaHora({ horaInicio: '19:30', horaFim: '21:00' })).toBe('19:30 às 21:00')
  })
  it('convidaveis: sem o tablet; só adultos quando é surpresa', () => {
    const ms = [{ userId: 'a', nome: 'A', papel: 'adulto' as const }, { userId: 'f', nome: 'F', papel: 'filho' as const }, { userId: 'q', nome: null, papel: 'quadro' as const }]
    expect(convidaveis(ms, false).map((m) => m.userId)).toEqual(['a', 'f'])
    expect(convidaveis(ms, true).map((m) => m.userId)).toEqual(['a'])
  })
  it('resumirRespostas', () => {
    expect(resumirRespostas([{ compromissoId: '1', userId: 'a', resposta: 'vou', recado: null }, { compromissoId: '1', userId: 'b', resposta: 'talvez', recado: null }, { compromissoId: '1', userId: 'c', resposta: null, recado: null }, { compromissoId: '1', userId: 'd', resposta: 'nao_vou', recado: 'x' }])).toEqual({ vou: 1, talvez: 1, naoVou: 1, semResposta: 1 })
  })
  it('só adulto cria compromisso', () => {
    expect(podeCriarCompromisso('adulto')).toBe(true)
    expect(podeCriarCompromisso('filho')).toBe(false)
    expect(podeCriarCompromisso('quadro')).toBe(false)
  })
})

describe('edição de compromisso', () => {
  const antes = { dia: '2026-12-08', horaInicio: '15:00', horaFim: null }
  it('mudouDiaOuHora: dia, início ou término mudam; o resto não', () => {
    expect(mudouDiaOuHora(antes, { ...antes })).toBe(false)
    expect(mudouDiaOuHora(antes, { ...antes, dia: '2026-12-09' })).toBe(true)
    expect(mudouDiaOuHora(antes, { ...antes, horaInicio: '16:00' })).toBe(true)
    expect(mudouDiaOuHora(antes, { ...antes, horaFim: '16:00' })).toBe(true)
    expect(mudouDiaOuHora(antes, { ...antes, horaInicio: null })).toBe(true)
  })
  it('diferencaDeConvites: quem entra e quem sai; quem fica não aparece', () => {
    expect(diferencaDeConvites(['a', 'b'], ['b', 'c'])).toEqual({ adicionar: ['c'], remover: ['a'] })
    expect(diferencaDeConvites(['a'], ['a'])).toEqual({ adicionar: [], remover: [] })
    expect(diferencaDeConvites([], ['a', 'a'])).toEqual({ adicionar: ['a'], remover: [] })
  })
  it('qualquer adulto edita; filho e tablet não', () => {
    expect(podeEditarCompromisso('adulto')).toBe(true)
    expect(podeEditarCompromisso('filho')).toBe(false)
    expect(podeEditarCompromisso('quadro')).toBe(false)
  })
})

describe('o que já passou', () => {
  const HOJE = '2026-12-14'
  const oc = (o: Partial<Compromisso>, dia = HOJE) => ({ dia, compromisso: comp({ dia, ...o }) })

  it('horaDoFim: usa o término; sem término, início + 1h; dia todo não tem fim', () => {
    expect(horaDoFim({ horaInicio: '19:00', horaFim: '20:30' })).toBe('20:30')
    expect(horaDoFim({ horaInicio: '19:00', horaFim: null })).toBe('20:00')
    expect(horaDoFim({ horaInicio: '08:05', horaFim: null })).toBe('09:05')
    expect(horaDoFim({ horaInicio: null, horaFim: null })).toBeNull()
  })

  it('horaDoFim: início perto da meia-noite termina às 23:59 (não passa para o dia seguinte)', () => {
    expect(horaDoFim({ horaInicio: '23:30', horaFim: null })).toBe('23:59')
  })

  it('jaPassou: dia anterior passou; dia futuro não', () => {
    expect(jaPassou(oc({ horaInicio: '10:00' }, '2026-12-13'), HOJE, '00:01')).toBe(true)
    expect(jaPassou(oc({ horaInicio: '10:00' }, '2026-12-15'), HOJE, '23:59')).toBe(false)
  })

  it('jaPassou: hoje com término some depois do término; no minuto exato ainda vale', () => {
    const o = oc({ horaInicio: '18:00', horaFim: '19:00' })
    expect(jaPassou(o, HOJE, '18:30')).toBe(false)
    expect(jaPassou(o, HOJE, '19:00')).toBe(false)
    expect(jaPassou(o, HOJE, '19:01')).toBe(true)
  })

  it('jaPassou: hoje sem término vale 1h depois do início', () => {
    const o = oc({ horaInicio: '08:00' })
    expect(jaPassou(o, HOJE, '09:00')).toBe(false)
    expect(jaPassou(o, HOJE, '09:01')).toBe(true)
  })

  it('jaPassou: o dia todo fica até o fim do dia', () => {
    expect(jaPassou(oc({}), HOJE, '23:59')).toBe(false)
  })

  it('jaPassou: vale por ocorrência, então a repetição de hoje some e a de amanhã continua', () => {
    const c = comp({ id: 'r', dia: '2026-12-07', repete: 'semanal', horaInicio: '07:00', horaFim: '08:00' })
    const dias = agruparPorDia(ocorrenciasEntre([c], HOJE, '2026-12-21'))
    expect(semOsQueJaPassaram(dias, HOJE, '12:00').map((d) => d.dia)).toEqual(['2026-12-21'])
    expect(semOsQueJaPassaram(dias, HOJE, '07:30').map((d) => d.dia)).toEqual([HOJE, '2026-12-21'])
  })

  it('semOsQueJaPassaram: tira o item que passou e mantém o outro do mesmo dia; dia vazio sai', () => {
    const dias = agruparPorDia(ocorrenciasEntre([comp({ id: 'a', dia: HOJE, horaInicio: '08:00', horaFim: '09:00' }), comp({ id: 'b', dia: HOJE, horaInicio: '20:00' }), comp({ id: 'c', dia: '2026-12-15', horaInicio: '07:00' })], HOJE, '2026-12-20'))
    expect(semOsQueJaPassaram(dias, HOJE, '21:30').map((d) => [d.dia, d.itens.map((i) => i.compromisso.id)])).toEqual([['2026-12-15', ['c']]])
    expect(semOsQueJaPassaram(dias, HOJE, '10:00').map((d) => [d.dia, d.itens.map((i) => i.compromisso.id)])).toEqual([[HOJE, ['b']], ['2026-12-15', ['c']]])
  })
})
