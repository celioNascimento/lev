import { describe, expect, it } from 'vitest'
import type { Membro } from './agenda'
import { estadoDaTarefa, podeCriarTarefa, podeEditarTarefa, podeMudarPrivacidade, podeVerTarefa, precisaConferir, proximoPrazo, responsaveis, rotuloDoPrazo, separarTarefas, validarNovaTarefa, type Tarefa } from './tarefas'

const HOJE = '2026-12-04'
const tar = (o: Partial<Tarefa> = {}): Tarefa => ({ id: 't', responsavelId: 'leo', criadoPor: 'ana', titulo: 'Dever', materia: null, prazo: '2026-12-10', repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...o })

describe('validarNovaTarefa', () => {
  it('aceita e limpa os textos', () => {
    const v = validarNovaTarefa({ titulo: '  Dever   de casa ', materia: ' Matemática ', prazo: '2026-12-10', repeteSemanal: true }, HOJE)
    expect(v).toEqual({ ok: true, valor: { titulo: 'Dever de casa', materia: 'Matemática', prazo: '2026-12-10', repeteSemanal: true, privada: false } })
  })
  it('matéria vazia vira nula e repetir só vale com true', () => {
    const v = validarNovaTarefa({ titulo: 'Lixo', materia: '  ', prazo: HOJE, repeteSemanal: 'sim' }, HOJE)
    expect(v).toEqual({ ok: true, valor: { titulo: 'Lixo', materia: null, prazo: HOJE, repeteSemanal: false, privada: false } })
  })
  it('recusa título vazio ou longo, matéria longa, prazo inválido ou passado', () => {
    expect(validarNovaTarefa({ titulo: ' ', prazo: HOJE }, HOJE).ok).toBe(false)
    expect(validarNovaTarefa({ titulo: 'a'.repeat(81), prazo: HOJE }, HOJE).ok).toBe(false)
    expect(validarNovaTarefa({ titulo: 'a', materia: 'm'.repeat(41), prazo: HOJE }, HOJE).ok).toBe(false)
    expect(validarNovaTarefa({ titulo: 'a', prazo: '2026-02-30' }, HOJE).ok).toBe(false)
    expect(validarNovaTarefa({ titulo: 'a', prazo: undefined }, HOJE).ok).toBe(false)
    const passado = validarNovaTarefa({ titulo: 'a', prazo: '2026-12-03' }, HOJE)
    expect(passado.ok === false && passado.erro).toBe('Esse prazo já passou.')
  })
})

describe('podeCriarTarefa', () => {
  it('adulto cria para qualquer um, filho só para si, tablet nunca', () => {
    expect(podeCriarTarefa('adulto', 'ana', 'leo')).toBe(true)
    expect(podeCriarTarefa('filho', 'leo', 'leo')).toBe(true)
    expect(podeCriarTarefa('filho', 'leo', 'bia')).toBe(false)
    expect(podeCriarTarefa('quadro', 'tab', 'tab')).toBe(false)
  })
  it('só tarefa de filho precisa de conferência', () => {
    expect(precisaConferir('filho')).toBe(true)
    expect(precisaConferir('adulto')).toBe(false)
  })
})

describe('estadoDaTarefa', () => {
  it('a fazer, atrasada, feita e conferida', () => {
    expect(estadoDaTarefa(tar(), HOJE)).toBe('a_fazer')
    expect(estadoDaTarefa(tar({ prazo: HOJE }), HOJE)).toBe('a_fazer')
    expect(estadoDaTarefa(tar({ prazo: '2026-12-03' }), HOJE)).toBe('atrasada')
    expect(estadoDaTarefa(tar({ prazo: '2026-12-03', feitaEm: '2026-12-03T10:00:00Z' }), HOJE)).toBe('feita')
    expect(estadoDaTarefa(tar({ feitaEm: 'x', conferidaEm: 'y' }), HOJE)).toBe('conferida')
  })
})

describe('proximoPrazo', () => {
  it('soma 7 dias', () => expect(proximoPrazo('2026-12-07', HOJE)).toBe('2026-12-14'))
  it('pula semanas se a conferência veio tarde', () => {
    expect(proximoPrazo('2026-11-02', HOJE)).toBe('2026-12-07')
    expect(proximoPrazo('2026-11-27', HOJE)).toBe('2026-12-04')
  })
  it('atravessa fim de mês e de ano', () => expect(proximoPrazo('2026-12-28', '2026-12-28')).toBe('2027-01-04'))
})

describe('rotuloDoPrazo', () => {
  it('hoje, amanhã, atrasada e data', () => {
    expect(rotuloDoPrazo(HOJE, HOJE)).toBe('Hoje')
    expect(rotuloDoPrazo('2026-12-05', HOJE)).toBe('Amanhã')
    expect(rotuloDoPrazo('2026-12-03', HOJE)).toBe('Atrasada 1 dia')
    expect(rotuloDoPrazo('2026-12-01', HOJE)).toBe('Atrasada 3 dias')
    expect(rotuloDoPrazo('2026-12-12', HOJE)).toBe('12/12')
  })
})

describe('separarTarefas', () => {
  it('separa em três blocos, ordenados', () => {
    const r = separarTarefas(
      [
        tar({ id: 'a', prazo: '2026-12-12' }),
        tar({ id: 'b', prazo: '2026-12-01' }),
        tar({ id: 'c', feitaEm: '2026-12-04T09:00:00Z' }),
        tar({ id: 'd', feitaEm: 'x', conferidaEm: '2026-12-03T09:00:00Z' }),
        tar({ id: 'e', feitaEm: 'x', conferidaEm: '2026-11-01T09:00:00Z' }),
      ],
      HOJE,
    )
    expect(r.aFazer.map((t) => t.id)).toEqual(['b', 'a'])
    expect(r.aguardando.map((t) => t.id)).toEqual(['c'])
    expect(r.conferidas.map((t) => t.id)).toEqual(['d'])
  })
})

describe('responsaveis', () => {
  const membros: Membro[] = [
    { userId: 'ana', nome: 'Ana', papel: 'adulto' },
    { userId: 'leo', nome: 'Léo', papel: 'filho' },
    { userId: 'tab', nome: 'Sala', papel: 'quadro' },
  ]
  it('adulto escolhe entre adultos e filhos, sem o tablet', () => expect(responsaveis(membros, 'adulto', 'ana').map((m) => m.userId)).toEqual(['ana', 'leo']))
  it('filho só se vê', () => expect(responsaveis(membros, 'filho', 'leo').map((m) => m.userId)).toEqual(['leo']))
})

describe('privacidade e edição', () => {
  it('tarefa pública todos veem; privada só quem recebeu e os adultos', () => {
    expect(podeVerTarefa(tar(), 'filho', 'bia')).toBe(true)
    expect(podeVerTarefa(tar({ privada: true }), 'filho', 'bia')).toBe(false)
    expect(podeVerTarefa(tar({ privada: true }), 'filho', 'leo')).toBe(true)
    expect(podeVerTarefa(tar({ privada: true }), 'adulto', 'ana')).toBe(true)
    expect(podeVerTarefa(tar({ privada: true }), 'quadro', 'tab')).toBe(false)
    expect(podeVerTarefa(tar(), 'quadro', 'tab')).toBe(true)
  })
  it('edita tudo: adulto, ou o filho que criou para si; nunca depois de conferida', () => {
    expect(podeEditarTarefa(tar(), 'adulto', 'ana')).toBe(true)
    expect(podeEditarTarefa(tar({ criadoPor: 'leo' }), 'filho', 'leo')).toBe(true)
    expect(podeEditarTarefa(tar({ criadoPor: 'ana' }), 'filho', 'leo')).toBe(false)
    expect(podeEditarTarefa(tar({ criadoPor: 'leo' }), 'filho', 'bia')).toBe(false)
    expect(podeEditarTarefa(tar({ conferidaEm: 'x' }), 'adulto', 'ana')).toBe(false)
    expect(podeEditarTarefa(tar(), 'quadro', 'tab')).toBe(false)
  })
  it('muda a privacidade: quem recebeu ou o adulto', () => {
    expect(podeMudarPrivacidade(tar(), 'filho', 'leo')).toBe(true)
    expect(podeMudarPrivacidade(tar(), 'filho', 'bia')).toBe(false)
    expect(podeMudarPrivacidade(tar(), 'adulto', 'ana')).toBe(true)
    expect(podeMudarPrivacidade(tar(), 'quadro', 'tab')).toBe(false)
    expect(podeMudarPrivacidade(tar({ conferidaEm: 'x' }), 'adulto', 'ana')).toBe(false)
  })
})
