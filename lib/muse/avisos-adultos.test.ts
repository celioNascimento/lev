import { describe, expect, it } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import {
  CAMPOS_DO_AVISO,
  LIMITE_AVISOS_POR_CONSULTA,
  RETENCAO_AVISO_DIAS,
  VALIDADE_AVISO_DIAS,
  deveApagarAviso,
  destinatariosDoAviso,
  estadoDoAviso,
  expiracaoDoAviso,
  montarAvisoParaOMuse,
  mudouParaAviso,
  pendentesDoMuse,
  planejarCancelamento,
  planejarCriacao,
  planejarEdicao,
  proximaVersao,
  type AvisoGravado,
  type CompromissoDoAviso,
  type MinimoDoCancelado,
} from './avisos-adultos'

const CELIO = 'user-celio'
const GISELLE = 'user-giselle'
const LUCAS = 'user-lucas'
const FILHO = 'user-filho'
const TABLET = 'user-tablet'
const COMP = 'comp-1'
const AGORA = new Date('2026-12-16T16:00:00Z')
const DIA = 24 * 60 * 60 * 1000
const dias = (n: number, de = AGORA) => new Date(de.getTime() + n * DIA)

const membros: Membro[] = [
  { userId: CELIO, nome: 'Célio', papel: 'adulto' },
  { userId: GISELLE, nome: 'Giselle', papel: 'adulto' },
  { userId: LUCAS, nome: 'Lucas', papel: 'adulto' },
  { userId: FILHO, nome: 'Filho', papel: 'filho' },
  { userId: TABLET, nome: 'Tablet', papel: 'quadro' },
]
const minimo: MinimoDoCancelado = { titulo: 'Dentista', dia: '2027-01-11', horaInicio: '14:00' }

let n = 0
function aviso(p: Partial<AvisoGravado> & Pick<AvisoGravado, 'userId' | 'tipo' | 'versao'>): AvisoGravado {
  n++
  return {
    id: `aviso-${n}`,
    compromissoId: COMP,
    criadoEm: new Date(AGORA.getTime() - 60_000),
    expiraEm: dias(VALIDADE_AVISO_DIAS),
    entregueEm: null,
    titulo: null,
    dia: null,
    horaInicio: null,
    ...p,
  }
}
const entregue = (p: Parameters<typeof aviso>[0]) => aviso({ entregueEm: new Date(AGORA.getTime() - 30_000), ...p })

describe('destinatariosDoAviso', () => {
  it('com paraQuem, só ele (o criador não está nos convidados)', () => {
    expect(destinatariosDoAviso({ membros, convidados: [GISELLE], criador: CELIO })).toEqual([GISELLE])
  })
  it('para todos: os adultos convidados, menos quem criou', () => {
    expect(destinatariosDoAviso({ membros, convidados: [CELIO, GISELLE, LUCAS], criador: CELIO })).toEqual([GISELLE, LUCAS])
  })
  it('filho e tablet nunca recebem, nem como convidados', () => {
    expect(destinatariosDoAviso({ membros, convidados: [GISELLE, FILHO, TABLET], criador: CELIO })).toEqual([GISELLE])
    expect(destinatariosDoAviso({ membros, convidados: [FILHO, TABLET], criador: CELIO })).toEqual([])
  })
  it('quem não é da casa e papel desconhecido ficam de fora (falha fechada)', () => {
    const estranhos = [...membros, { userId: 'x', nome: null, papel: 'admin' as unknown as Membro['papel'] }]
    expect(destinatariosDoAviso({ membros: estranhos, convidados: ['x', 'de-fora', GISELLE], criador: CELIO })).toEqual([GISELLE])
  })
  it('sem repetir e com criador desconhecido', () => {
    expect(destinatariosDoAviso({ membros, convidados: [GISELLE, GISELLE], criador: null })).toEqual([GISELLE])
  })
  it('criador que também é o paraQuem não recebe aviso da própria criação', () => {
    expect(destinatariosDoAviso({ membros, convidados: [CELIO], criador: CELIO })).toEqual([])
  })
})

describe('mudouParaAviso', () => {
  const base = { dia: '2027-01-11', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica' }
  it('dia, hora de início, hora de término e local avisam', () => {
    expect(mudouParaAviso(base, { ...base, dia: '2027-01-12' })).toBe(true)
    expect(mudouParaAviso(base, { ...base, horaInicio: '15:00' })).toBe(true)
    expect(mudouParaAviso(base, { ...base, horaFim: null })).toBe(true)
    expect(mudouParaAviso(base, { ...base, local: 'Outra clínica' })).toBe(true)
    expect(mudouParaAviso(base, { ...base, local: null })).toBe(true)
  })
  it('nada mudou: não avisa (título e repetição nem entram na conta)', () => {
    expect(mudouParaAviso(base, { ...base })).toBe(false)
    expect(mudouParaAviso({ ...base, local: null }, { ...base, local: null })).toBe(false)
  })
})

describe('validade e limpeza', () => {
  it('o aviso vale 7 dias', () => {
    expect(VALIDADE_AVISO_DIAS).toBe(7)
    expect(expiracaoDoAviso(AGORA).toISOString()).toBe('2026-12-23T16:00:00.000Z')
  })
  it('estado: pendente, entregue ou expirado', () => {
    expect(estadoDoAviso({ entregueEm: null, expiraEm: dias(1) }, AGORA)).toBe('pendente')
    expect(estadoDoAviso({ entregueEm: AGORA, expiraEm: dias(1) }, AGORA)).toBe('entregue')
    expect(estadoDoAviso({ entregueEm: null, expiraEm: dias(-1) }, AGORA)).toBe('expirado')
  })
  it('no instante exato da expiração já está expirado', () => {
    expect(estadoDoAviso({ entregueEm: null, expiraEm: AGORA }, AGORA)).toBe('expirado')
  })
  it('entregue ou expirado só é apagado 7 dias depois', () => {
    expect(RETENCAO_AVISO_DIAS).toBe(7)
    const entregueHa6 = { entregueEm: dias(-6), expiraEm: dias(1) }
    const entregueHa7 = { entregueEm: dias(-7), expiraEm: dias(1) }
    expect(deveApagarAviso(entregueHa6, AGORA)).toBe(false)
    expect(deveApagarAviso(entregueHa7, AGORA)).toBe(true)
    expect(deveApagarAviso({ entregueEm: null, expiraEm: dias(-6) }, AGORA)).toBe(false)
    expect(deveApagarAviso({ entregueEm: null, expiraEm: dias(-7) }, AGORA)).toBe(true)
  })
  it('pendente e dentro da validade nunca é apagado', () => {
    expect(deveApagarAviso({ entregueEm: null, expiraEm: dias(3) }, AGORA)).toBe(false)
  })
})

describe('proximaVersao', () => {
  it('começa em 1 e sobe a partir da maior versão da pessoa', () => {
    expect(proximaVersao([], GISELLE)).toBe(1)
    const ex = [aviso({ userId: GISELLE, tipo: 'criado', versao: 1 }), aviso({ userId: GISELLE, tipo: 'alterado', versao: 3 }), aviso({ userId: LUCAS, tipo: 'criado', versao: 9 })]
    expect(proximaVersao(ex, GISELLE)).toBe(4)
    expect(proximaVersao(ex, LUCAS)).toBe(10)
  })
})

describe('planejarCriacao', () => {
  it('uma linha `criado` versão 1 por destinatário, válida por 7 dias e sem texto', () => {
    const plano = planejarCriacao({ compromissoId: COMP, destinatarios: [GISELLE, LUCAS], agora: AGORA })
    expect(plano.apagar).toEqual([])
    expect(plano.criar).toEqual([
      { userId: GISELLE, compromissoId: COMP, tipo: 'criado', versao: 1, expiraEm: dias(7), minimo: null },
      { userId: LUCAS, compromissoId: COMP, tipo: 'criado', versao: 1, expiraEm: dias(7), minimo: null },
    ])
  })
  it('sem destinatários, nada é gravado; repetidos viram um só', () => {
    expect(planejarCriacao({ compromissoId: COMP, destinatarios: [], agora: AGORA }).criar).toEqual([])
    expect(planejarCriacao({ compromissoId: COMP, destinatarios: [GISELLE, GISELLE], agora: AGORA }).criar).toHaveLength(1)
  })
})

describe('planejarEdicao', () => {
  const edicao = (e: Partial<Parameters<typeof planejarEdicao>[0]>) =>
    planejarEdicao({ compromissoId: COMP, antes: [GISELLE], depois: [GISELLE], mudou: true, minimo, existentes: [], agora: AGORA, ...e })

  it('mudou e o `criado` já foi entregue: grava `alterado` com versão + 1', () => {
    const plano = edicao({ existentes: [entregue({ userId: GISELLE, tipo: 'criado', versao: 1 })] })
    expect(plano.criar).toEqual([{ userId: GISELLE, compromissoId: COMP, tipo: 'alterado', versao: 2, expiraEm: dias(7), minimo: null }])
    expect(plano.apagar).toEqual([])
  })
  it('não duplica: com `criado` ainda pendente, nada é gravado', () => {
    expect(edicao({ existentes: [aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })] })).toEqual({ criar: [], apagar: [] })
  })
  it('não duplica: com `alterado` pendente, nada é gravado', () => {
    const ex = [entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }), aviso({ userId: GISELLE, tipo: 'alterado', versao: 2 })]
    expect(edicao({ existentes: ex }).criar).toEqual([])
  })
  it('`criado` expirado sem entrega não segura o aviso: grava `alterado`', () => {
    const expirado = aviso({ userId: GISELLE, tipo: 'criado', versao: 1, expiraEm: dias(-1) })
    expect(edicao({ existentes: [expirado] }).criar.map((a) => [a.tipo, a.versao])).toEqual([['alterado', 2]])
  })
  it('nada mudou em dia, hora ou local: não grava nada', () => {
    expect(edicao({ mudou: false, existentes: [entregue({ userId: GISELLE, tipo: 'criado', versao: 1 })] })).toEqual({ criar: [], apagar: [] })
  })
  it('quem entrou na lista recebe `criado`', () => {
    const plano = edicao({ antes: [GISELLE], depois: [GISELLE, LUCAS], mudou: false })
    expect(plano.criar).toEqual([{ userId: LUCAS, compromissoId: COMP, tipo: 'criado', versao: 1, expiraEm: dias(7), minimo: null }])
  })
  it('quem entrou e a edição mudou o horário: só `criado` (ele já lê o horário novo)', () => {
    const plano = edicao({ antes: [GISELLE], depois: [GISELLE, LUCAS], mudou: true, existentes: [aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })] })
    expect(plano.criar.map((a) => [a.userId, a.tipo])).toEqual([[LUCAS, 'criado']])
  })
  it('quem entrou de novo depois de sair continua a numeração de versões', () => {
    const ex = [entregue({ userId: LUCAS, tipo: 'criado', versao: 1 }), entregue({ userId: LUCAS, tipo: 'cancelado', versao: 2, titulo: 'x', dia: '2027-01-11' })]
    const plano = edicao({ antes: [], depois: [LUCAS], mudou: false, existentes: ex })
    expect(plano.criar.map((a) => [a.tipo, a.versao])).toEqual([['criado', 3]])
  })
  it('quem saiu e já sabia do compromisso recebe `cancelado` com o mínimo', () => {
    const plano = edicao({ antes: [GISELLE, LUCAS], depois: [GISELLE], mudou: false, existentes: [entregue({ userId: LUCAS, tipo: 'criado', versao: 1 })] })
    expect(plano.criar).toEqual([{ userId: LUCAS, compromissoId: COMP, tipo: 'cancelado', versao: 2, expiraEm: dias(7), minimo }])
  })
  it('quem saiu sem nunca ter sabido não recebe nada, e o que esperava por ele é apagado', () => {
    const pendente = aviso({ userId: LUCAS, tipo: 'criado', versao: 1 })
    const plano = edicao({ antes: [GISELLE, LUCAS], depois: [GISELLE], mudou: false, existentes: [pendente] })
    expect(plano.criar).toEqual([])
    expect(plano.apagar).toEqual([pendente.id])
  })
  it('o `cancelado` não leva local, só título, dia e hora de início', () => {
    const plano = edicao({ antes: [LUCAS], depois: [], mudou: false, existentes: [entregue({ userId: LUCAS, tipo: 'criado', versao: 1 })] })
    expect(Object.keys(plano.criar[0].minimo ?? {}).sort()).toEqual(['dia', 'horaInicio', 'titulo'])
  })
})

describe('planejarCancelamento', () => {
  const cancelar = (existentes: AvisoGravado[]) => planejarCancelamento({ compromissoId: COMP, minimo, existentes, agora: AGORA })

  it('criado entregue: grava `cancelado` com o mínimo', () => {
    const plano = cancelar([entregue({ userId: GISELLE, tipo: 'criado', versao: 1 })])
    expect(plano.criar).toEqual([{ userId: GISELLE, compromissoId: COMP, tipo: 'cancelado', versao: 2, expiraEm: dias(7), minimo }])
    expect(plano.apagar).toEqual([])
  })
  it('criado ainda não entregue: apaga e não grava cancelamento (ela nunca soube)', () => {
    const pendente = aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })
    expect(cancelar([pendente])).toEqual({ criar: [], apagar: [pendente.id] })
  })
  it('entregou o `criado` e há `alterado` pendente: apaga o pendente e grava `cancelado` (versão 3)', () => {
    const alterado = aviso({ userId: GISELLE, tipo: 'alterado', versao: 2 })
    const plano = cancelar([entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }), alterado])
    expect(plano.apagar).toEqual([alterado.id])
    expect(plano.criar.map((a) => [a.tipo, a.versao])).toEqual([['cancelado', 3]])
  })
  it('cada pessoa é tratada à parte', () => {
    const lucas = aviso({ userId: LUCAS, tipo: 'criado', versao: 1 })
    const plano = cancelar([entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }), lucas])
    expect(plano.criar.map((a) => a.userId)).toEqual([GISELLE])
    expect(plano.apagar).toEqual([lucas.id])
  })
  it('quem já recebeu o cancelamento (entregue) não recebe outro', () => {
    const ex = [entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }), entregue({ userId: GISELLE, tipo: 'cancelado', versao: 2, titulo: 'x', dia: '2027-01-11' })]
    expect(cancelar(ex)).toEqual({ criar: [], apagar: [] })
  })
  it('`cancelado` ainda pendente: não duplica', () => {
    const ex = [entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }), aviso({ userId: GISELLE, tipo: 'cancelado', versao: 2, titulo: 'x', dia: '2027-01-11' })]
    expect(cancelar(ex).criar).toEqual([])
  })
  it('sem avisos, nada acontece', () => {
    expect(cancelar([])).toEqual({ criar: [], apagar: [] })
  })
  it('saiu e voltou sem ter recebido o novo `criado`: o último entregue foi o cancelamento, então não cancela de novo', () => {
    const ex = [
      entregue({ userId: LUCAS, tipo: 'criado', versao: 1 }),
      entregue({ userId: LUCAS, tipo: 'cancelado', versao: 2, titulo: 'x', dia: '2027-01-11' }),
      aviso({ userId: LUCAS, tipo: 'criado', versao: 3 }),
    ]
    const plano = cancelar(ex)
    expect(plano.criar).toEqual([])
    expect(plano.apagar).toEqual([ex[2].id])
  })
})

describe('pendentesDoMuse', () => {
  it('só os avisos da pessoa dona da chave', () => {
    const deLa = aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })
    const dele = aviso({ userId: CELIO, tipo: 'criado', versao: 1 })
    expect(pendentesDoMuse([deLa, dele], GISELLE, AGORA)).toEqual([deLa])
  })
  it('sem dono da chave, nada sai', () => {
    expect(pendentesDoMuse([aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })], '', AGORA)).toEqual([])
  })
  it('entregue e expirado não aparecem', () => {
    const lista = [
      entregue({ userId: GISELLE, tipo: 'criado', versao: 1 }),
      aviso({ userId: GISELLE, tipo: 'criado', versao: 2, expiraEm: dias(-1) }),
    ]
    expect(pendentesDoMuse(lista, GISELLE, AGORA)).toEqual([])
  })
  it('criado ou alterado cujo compromisso foi apagado (id nulo) não aparece; cancelado aparece', () => {
    const orfao = aviso({ userId: GISELLE, tipo: 'alterado', versao: 2, compromissoId: null })
    const cancelado = aviso({ userId: GISELLE, tipo: 'cancelado', versao: 3, compromissoId: null, titulo: 'Dentista', dia: '2027-01-11' })
    expect(pendentesDoMuse([orfao, cancelado], GISELLE, AGORA)).toEqual([cancelado])
  })
  it('cancelado sem o mínimo não aparece (falha fechada)', () => {
    expect(pendentesDoMuse([aviso({ userId: GISELLE, tipo: 'cancelado', versao: 2, compromissoId: null })], GISELLE, AGORA)).toEqual([])
  })
  it('mais antigos primeiro, no máximo 20', () => {
    const lista = Array.from({ length: 25 }, (_, i) => aviso({ userId: GISELLE, tipo: 'criado', versao: i + 1, criadoEm: new Date(AGORA.getTime() - (i + 1) * 1000) }))
    const saida = pendentesDoMuse(lista, GISELLE, AGORA)
    expect(saida).toHaveLength(LIMITE_AVISOS_POR_CONSULTA)
    expect(saida[0].criadoEm.getTime()).toBeLessThan(saida[1].criadoEm.getTime())
    expect(saida[0].versao).toBe(25)
  })
  it('não altera a lista recebida', () => {
    const lista = [aviso({ userId: GISELLE, tipo: 'criado', versao: 2 }), aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })]
    const copia = [...lista]
    pendentesDoMuse(lista, GISELLE, AGORA)
    expect(lista).toEqual(copia)
  })
})

describe('montarAvisoParaOMuse', () => {
  const compromisso: CompromissoDoAviso = { titulo: 'Dentista', dia: '2027-01-11', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica Centro', criadoPor: CELIO }

  it('criado e alterado leem o compromisso atual e mostram o nome de quem criou', () => {
    const a = aviso({ userId: GISELLE, tipo: 'alterado', versao: 2 })
    expect(montarAvisoParaOMuse(a, compromisso, membros)).toEqual({
      id: a.id, tipo: 'alterado', versao: 2, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica Centro', criadoPor: 'Célio',
    })
  })
  it('criador sem nome ou desconhecido vira "Alguém da família"', () => {
    const a = aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })
    expect(montarAvisoParaOMuse(a, { ...compromisso, criadoPor: null }, membros)?.criadoPor).toBe('Alguém da família')
    expect(montarAvisoParaOMuse(a, { ...compromisso, criadoPor: 'sumiu' }, membros)?.criadoPor).toBe('Alguém da família')
  })
  it('cancelado usa só o mínimo guardado: sem local, sem hora de término e sem criador', () => {
    const a = aviso({ userId: GISELLE, tipo: 'cancelado', versao: 3, compromissoId: null, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '14:00' })
    expect(montarAvisoParaOMuse(a, null, membros)).toEqual({
      id: a.id, tipo: 'cancelado', versao: 3, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '14:00', horaFim: null, local: null, criadoPor: null,
    })
  })
  it('cancelado ignora um compromisso que apareça por engano (não vaza o local)', () => {
    const a = aviso({ userId: GISELLE, tipo: 'cancelado', versao: 3, titulo: 'Dentista', dia: '2027-01-11' })
    expect(montarAvisoParaOMuse(a, compromisso, membros)?.local).toBeNull()
  })
  it('criado ou alterado sem o compromisso, e cancelado sem o mínimo: não mostra', () => {
    expect(montarAvisoParaOMuse(aviso({ userId: GISELLE, tipo: 'criado', versao: 1 }), null, membros)).toBeNull()
    expect(montarAvisoParaOMuse(aviso({ userId: GISELLE, tipo: 'cancelado', versao: 2 }), null, membros)).toBeNull()
  })
  it('a lista de campos está travada: mudar um campo exige mudar este teste', () => {
    expect([...CAMPOS_DO_AVISO]).toEqual(['id', 'tipo', 'versao', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'criadoPor'])
  })
  it('a saída tem exatamente os campos da lista, sem id de login, de casa nem de compromisso', () => {
    const a = aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })
    const saida = montarAvisoParaOMuse(a, compromisso, membros)!
    expect(Object.keys(saida).sort()).toEqual([...CAMPOS_DO_AVISO].sort())
    const texto = JSON.stringify(saida)
    for (const proibido of [GISELLE, CELIO, COMP, 'userId', 'casaId', 'compromissoId']) expect(texto).not.toContain(proibido)
  })
  it('campo extra no compromisso (e-mail, id, convidados) não sai', () => {
    const a = aviso({ userId: GISELLE, tipo: 'criado', versao: 1 })
    const sujo = { ...compromisso, email: 'a@b.com', convidados: [GISELLE], id: COMP } as unknown as CompromissoDoAviso
    const saida = montarAvisoParaOMuse(a, sujo, membros)!
    expect(Object.keys(saida)).not.toContain('email')
    expect(Object.keys(saida)).not.toContain('convidados')
  })
})
