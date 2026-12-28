import { describe, expect, it } from 'vitest'
import type { ContaAPagar } from '@/lib/financas/contas-a-pagar'
import type { Compromisso, Membro } from '@/lib/quadro/agenda'
import type { Lembrete } from '@/lib/quadro/lembretes'
import type { Pedido } from '@/lib/quadro/pedidos'
import type { Tarefa } from '@/lib/quadro/tarefas'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { itensDeAgenda, itensDeAniversarios, itensDeConciliacao, itensDeContas, itensDeFaturas, itensDeLembretes, itensDePedidos, itensDePedidosDoMuse, itensDeTarefas, itensDeVeiculos } from './fontes'

const HOJE = '2026-12-04'
const EU = 'eu'
const FILHO = 'filho1'
const membros: Membro[] = [
  { userId: EU, nome: 'Célio', papel: 'adulto' },
  { userId: FILHO, nome: 'Bia', papel: 'filho' },
]

describe('itensDeContas', () => {
  const conta = (o: Partial<ContaAPagar> & { id: string; dia: number }): ContaAPagar => ({ nome: o.id, grupo: 'Casa', sub: null, recorrencia: 'mensal', mes: null, dataAvulsa: null, valorEstimado: 100, inicio: '2026-01', fim: null, noCartao: false, transacaoOrigemId: null, ...o })

  it('traz atrasada, de hoje e que vence em breve, e ignora paga e distante', () => {
    const e = { inicio: '2026-12' }
    const contas = [conta({ id: 'luz', dia: 1, ...e }), conta({ id: 'agua', dia: 4, ...e }), conta({ id: 'net', dia: 6, ...e }), conta({ id: 'iptu', dia: 25, ...e }), conta({ id: 'gas', dia: 2, ...e })]
    const pagamentos = [{ contaId: 'gas', competencia: '2026-12', valorReal: 80, pagoEm: '2026-12-02', forma: 'dinheiro' as const, transacaoId: null }]
    const itens = itensDeContas({ contas, pagamentos, hoje: HOJE })
    const dosMes = itens.filter((i) => i.dia >= '2026-12-01').map((i) => i.titulo).sort()
    expect(dosMes).toEqual(['agua', 'luz', 'net'])
    expect(itens.find((i) => i.titulo === 'agua')).toMatchObject({ detalhe: 'Vence hoje', dependeDela: true, agora: false, href: '/contas/pagar' })
  })

  it('inclui a conta que ficou atrasada em mês anterior', () => {
    const itens = itensDeContas({ contas: [conta({ id: 'luz', dia: 10, inicio: '2026-11' })], pagamentos: [], hoje: HOJE })
    expect(itens.some((i) => i.dia === '2026-11-10')).toBe(true)
  })

  it('sem contas, nada', () => {
    expect(itensDeContas({ contas: [], pagamentos: [], hoje: HOJE })).toEqual([])
  })
})

describe('itensDeFaturas', () => {
  it('pede a confirmação hoje, com o nome do cartão', () => {
    const [i] = itensDeFaturas({ pendentes: [{ contaId: 'c1', mes: '2026-12', fechamento: '2026-12-01' }], nomes: { c1: 'Nubank' }, hoje: HOJE })
    expect(i).toMatchObject({ titulo: 'Fatura Nubank', dia: HOJE, dependeDela: true, agora: true, href: '/contas/cartao' })
  })
})

describe('itensDeAgenda', () => {
  const comp = (o: Partial<Compromisso> & { id: string; dia: string }): Compromisso => ({ titulo: o.id, horaInicio: null, horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: null, ...o })

  it('mostra os da semana, ignora os distantes e marca convite sem resposta', () => {
    const itens = itensDeAgenda({
      compromissos: [comp({ id: 'dentista', dia: '2026-12-05', horaInicio: '09:00', local: 'Clínica' }), comp({ id: 'escola', dia: '2026-12-08' }), comp({ id: 'longe', dia: '2026-12-30' })],
      convites: [{ compromissoId: 'escola', userId: EU, resposta: null, recado: null }, { compromissoId: 'dentista', userId: EU, resposta: 'vou', recado: null }],
      eu: EU,
      hoje: HOJE,
    })
    expect(itens.map((i) => i.titulo)).toEqual(['dentista', 'escola'])
    expect(itens[0]).toMatchObject({ detalhe: 'Clínica', hora: '09:00', dependeDela: false, agora: false })
    expect(itens[1]).toMatchObject({ detalhe: 'Convite sem resposta', dependeDela: true, agora: true })
  })

  it('com `agora`, o compromisso de hoje que já terminou não entra, nem se o convite está sem resposta', () => {
    const entrada = {
      compromissos: [comp({ id: 'cedo', dia: HOJE, horaInicio: '08:00', horaFim: '09:00' }), comp({ id: 'noite', dia: HOJE, horaInicio: '20:00' }), comp({ id: 'diaTodo', dia: HOJE })],
      convites: [{ compromissoId: 'cedo', userId: EU, resposta: null, recado: null }],
      eu: EU,
      hoje: HOJE,
    }
    expect(itensDeAgenda({ ...entrada, agora: '10:00' }).map((i) => i.titulo)).toEqual(['diaTodo', 'noite'])
    expect(itensDeAgenda({ ...entrada, agora: '21:30' }).map((i) => i.titulo)).toEqual(['diaTodo'])
  })

  it('sem `agora`, mostra tudo de hoje (como antes)', () => {
    const itens = itensDeAgenda({ compromissos: [comp({ id: 'cedo', dia: HOJE, horaInicio: '08:00', horaFim: '09:00' })], convites: [], eu: EU, hoje: HOJE })
    expect(itens.map((i) => i.titulo)).toEqual(['cedo'])
  })

  it('o convite sem resposta de outra pessoa não depende de mim', () => {
    const [i] = itensDeAgenda({ compromissos: [comp({ id: 'x', dia: HOJE })], convites: [{ compromissoId: 'x', userId: 'outro', resposta: null, recado: null }], eu: EU, hoje: HOJE })
    expect(i.dependeDela).toBe(false)
  })
})

describe('itensDeLembretes', () => {
  const lem = (o: Partial<Lembrete> & { id: string }): Lembrete => ({ responsavelId: EU, criadoPor: EU, titulo: o.id, dia: HOJE, ancora: HOJE, hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...o })

  it('só os abertos, da pessoa ou da família, até 7 dias', () => {
    const itens = itensDeLembretes({
      lembretes: [lem({ id: 'a' }), lem({ id: 'feito', feitoEm: '2026-12-03' }), lem({ id: 'de-outro', responsavelId: 'x' }), lem({ id: 'familia', responsavelId: 'x', daFamilia: true }), lem({ id: 'longe', dia: '2026-12-30' }), lem({ id: 'atrasado', dia: '2026-12-01' })],
      papel: 'adulto',
      eu: EU,
      hoje: HOJE,
    })
    expect(itens.map((i) => i.titulo).sort()).toEqual(['a', 'atrasado', 'familia'])
    expect(itens.find((i) => i.titulo === 'familia')?.dependeDela).toBe(false)
  })

  it('no tablet nada depende de ninguém', () => {
    const [i] = itensDeLembretes({ lembretes: [lem({ id: 'a', daFamilia: true })], papel: 'quadro', eu: EU, hoje: HOJE })
    expect(i.dependeDela).toBe(false)
  })
})

describe('itensDeTarefas', () => {
  const tar = (o: Partial<Tarefa> & { id: string }): Tarefa => ({ responsavelId: EU, criadoPor: null, titulo: o.id, materia: null, prazo: HOJE, repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...o })

  it('minhas tarefas abertas da semana (inclui atrasada) e não as dos outros', () => {
    const itens = itensDeTarefas({ tarefas: [tar({ id: 'a', prazo: '2026-12-01' }), tar({ id: 'b', responsavelId: FILHO }), tar({ id: 'longe', prazo: '2026-12-30' })], membros, papel: 'adulto', eu: EU, hoje: HOJE })
    expect(itens.map((i) => i.titulo)).toEqual(['a'])
  })

  it('adulto vê a tarefa feita pelo filho esperando conferência; filho não', () => {
    const feita = tar({ id: 'licao', responsavelId: FILHO, feitaEm: '2026-12-03' })
    const [i] = itensDeTarefas({ tarefas: [feita], membros, papel: 'adulto', eu: EU, hoje: HOJE })
    expect(i).toMatchObject({ detalhe: 'Conferir: feita por Bia', dia: HOJE, agora: true })
    expect(itensDeTarefas({ tarefas: [feita], membros, papel: 'filho', eu: FILHO, hoje: HOJE })).toEqual([])
  })

  it('tarefa privada de outra pessoa não aparece para filho', () => {
    expect(itensDeTarefas({ tarefas: [tar({ id: 'p', responsavelId: 'irmao', privada: true })], membros, papel: 'filho', eu: FILHO, hoje: HOJE })).toEqual([])
  })
})

describe('itensDePedidos', () => {
  const ped = (o: Partial<Pedido> & { id: string }): Pedido => ({ filhoId: FILHO, titulo: o.id, dia: '2026-12-06', horaInicio: null, local: null, recado: null, situacao: 'aberto', recadoResposta: null, compromissoId: null, criadaEm: '2026-12-03T10:00:00Z', ...o })

  it('pede resposta ao adulto que ainda não viu ou não respondeu', () => {
    const itens = itensDePedidos({
      pedidos: [ped({ id: 'festa' }), ped({ id: 'resolvido', situacao: 'aprovado' }), ped({ id: 'visto-e-respondido' })],
      vistos: [{ pedidoId: 'visto-e-respondido', userId: EU }],
      respostas: [{ pedidoId: 'visto-e-respondido', userId: EU }],
      membros,
      papel: 'adulto',
      eu: EU,
      hoje: HOJE,
    })
    expect(itens.map((i) => i.titulo)).toEqual(['festa'])
    expect(itens[0].detalhe).toBe('Bia pediu: responda')
    expect(itens[0].agora).toBe(true)
  })

  it('pedido que pede conversa volta para o adulto mesmo respondido', () => {
    const [i] = itensDePedidos({ pedidos: [ped({ id: 'x', situacao: 'conversar' })], vistos: [{ pedidoId: 'x', userId: EU }], respostas: [{ pedidoId: 'x', userId: EU }], membros, papel: 'adulto', eu: EU, hoje: HOJE })
    expect(i.detalhe).toBe('Vocês precisam conversar')
  })

  it('filho e tablet não veem pedidos aqui', () => {
    for (const papel of ['filho', 'quadro'] as const) expect(itensDePedidos({ pedidos: [ped({ id: 'x' })], vistos: [], respostas: [], membros, papel, eu: FILHO, hoje: HOJE })).toEqual([])
  })
})

describe('itensDeVeiculos', () => {
  const venc = (o: Partial<VencimentoVisto> & { id: string }): VencimentoVisto => ({ tipo: 'ipva', nome: 'IPVA', venceEm: '2026-12-10', estado: 'perto', texto: 'Vence em 6 dias', contaId: null, valorPago: null, pagoEm: null, anteriores: [], ...o })

  it('só vencido e perto, com o apelido do veículo (e a CNH sem apelido)', () => {
    const itens = itensDeVeiculos({
      vencimentos: [
        { veiculo: 'Onix', vencimento: venc({ id: '1' }) },
        { veiculo: 'Onix', vencimento: venc({ id: '2', estado: 'pago' }) },
        { veiculo: 'Onix', vencimento: venc({ id: '3', estado: 'em_dia' }) },
        { veiculo: null, vencimento: venc({ id: '4', tipo: 'cnh', nome: 'CNH', estado: 'vencido', venceEm: '2026-11-30', texto: 'Venceu há 4 dias' }) },
      ],
    })
    expect(itens.map((i) => i.titulo)).toEqual(['IPVA · Onix', 'CNH'])
    expect(itens[1]).toMatchObject({ dia: '2026-11-30', href: '/veiculos', agora: false })
  })
})

describe('itensDeAniversarios', () => {
  const HOJE_A = '2026-12-05'
  const membros: Membro[] = [
    { userId: 'eu', nome: 'Célio', papel: 'adulto' },
    { userId: 'esposa', nome: 'Gih', papel: 'adulto' },
    { userId: 'filha', nome: 'Ana', papel: 'filho' },
  ]
  const datas = { eu: { dia: 5, mes: 12, ano: 1985 }, esposa: { dia: 12, mes: 12, ano: 1990 }, filha: { dia: 5, mes: 12, ano: 2018 } }
  const base = { membros, datas, casamento: null, hoje: HOJE_A }

  it('nunca avisa o próprio aniversário', () => {
    const ids = itensDeAniversarios({ ...base, papel: 'adulto', eu: 'eu' }).map((i) => i.titulo)
    expect(ids).not.toContain('Aniversário de Célio')
  })

  it('no dia: urgente para o adulto, com a idade, e 7 dias antes cai em próximos dias com o lembrete de presente', () => {
    const itens = itensDeAniversarios({ ...base, papel: 'adulto', eu: 'eu' })
    const ana = itens.find((i) => i.titulo === 'Aniversário de Ana')!
    expect(ana.dia).toBe(HOJE_A)
    expect(ana.detalhe).toBe('É hoje · 8 anos')
    const gih = itens.find((i) => i.titulo === 'Aniversário de Gih')!
    expect(gih.dia).toBe('2026-12-12')
    expect(gih.detalhe).toBe('Faltam 7 dias · 36 anos · pense no presente')
    expect(gih.agora).toBe(false)
  })

  it('filho só vê o aniversário no dia, sem idade nem lembrete de presente', () => {
    // Hoje é aniversário do pai e da filha: ela vê só o do pai (o dela é dela). A mãe faz em 7 dias, sem aviso para filho.
    const itens = itensDeAniversarios({ ...base, papel: 'filho', eu: 'filha' })
    expect(itens.map((i) => i.titulo)).toEqual(['Aniversário de Célio'])
    expect(itens[0].detalhe).toBe('É hoje')
  })

  it('o aniversário de casamento é só do adulto', () => {
    const casamento = { dia: 8, mes: 12, ano: 2012 }
    const adulto = itensDeAniversarios({ ...base, casamento, papel: 'adulto', eu: 'eu' }).find((i) => i.titulo === 'Aniversário de casamento')
    expect(adulto?.detalhe).toBe('Faltam 3 dias · 14 anos')
    expect(itensDeAniversarios({ ...base, casamento, papel: 'filho', eu: 'filha' }).some((i) => i.titulo === 'Aniversário de casamento')).toBe(false)
    expect(itensDeAniversarios({ ...base, casamento, papel: 'quadro', eu: 'tablet' }).some((i) => i.titulo === 'Aniversário de casamento')).toBe(false)
  })

  it('ignora membro sem data e o tablet', () => {
    expect(itensDeAniversarios({ ...base, datas: {}, papel: 'adulto', eu: 'eu' })).toEqual([])
    expect(itensDeAniversarios({ ...base, membros: [{ userId: 't', nome: 'Tablet', papel: 'quadro' }], datas: { t: { dia: 5, mes: 12, ano: null } }, papel: 'adulto', eu: 'eu' })).toEqual([])
  })
})

describe('itensDePedidosDoMuse', () => {
  it('cada pedido vira um item urgente (pede resposta agora) que leva à tela do Muse', () => {
    const itens = itensDePedidosDoMuse({ hoje: HOJE, pedidos: [{ id: 'a', acao: 'criar', titulo: 'Dentista', validade: 'Vence em 5 h' }, { id: 'b', acao: 'excluir', titulo: 'Reunião', validade: 'Vence em 2 h' }, { id: 'c', acao: 'conta', titulo: 'Ingresso cinema', validade: 'Vence em 9 h' }] })
    expect(itens).toEqual([
      expect.objectContaining({ id: 'muse:a', fonte: 'muse', titulo: 'Muse propõe: Dentista', detalhe: 'Confirmar ou recusar · Vence em 5 h', dia: HOJE, dependeDela: true, agora: true, href: '/pedidos-do-muse' }),
      expect.objectContaining({ id: 'muse:b', fonte: 'muse', titulo: 'Muse quer excluir: Reunião' }),
      expect.objectContaining({ id: 'muse:c', fonte: 'muse', titulo: 'Muse propõe uma conta: Ingresso cinema', detalhe: 'Confirmar ou recusar · Vence em 9 h', href: '/pedidos-do-muse' }),
    ])
  })
  it('sem pedidos, nenhum item', () => {
    expect(itensDePedidosDoMuse({ hoje: HOJE, pedidos: [] })).toEqual([])
  })
  it('pedido do Claude (selo "via Claude") diz Claude no lugar de Muse e leva à mesma tela', () => {
    const itens = itensDePedidosDoMuse({ hoje: HOJE, pedidos: [{ id: 'a', acao: 'criar', titulo: 'Jantar', validade: 'Vence em 5 h', selo: 'via Claude' }, { id: 'b', acao: 'gasto', titulo: 'Pizza', validade: 'Vence em 2 h', selo: 'via Claude' }] })
    expect(itens).toEqual([
      expect.objectContaining({ id: 'muse:a', titulo: 'Claude propõe: Jantar', href: '/pedidos-do-muse' }),
      expect.objectContaining({ id: 'muse:b', titulo: 'Claude propõe um gasto: Pizza' }),
    ])
  })
})

describe('itensDeConciliacao', () => {
  it('sem pares, não há item', () => {
    expect(itensDeConciliacao({ pares: 0, hoje: HOJE })).toEqual([])
  })
  it('com pares, um item só, que leva à Conferência e nunca é urgente', () => {
    const [um] = itensDeConciliacao({ pares: 1, hoje: HOJE })
    expect(um.titulo).toBe('1 lançamento parece repetido')
    expect(um.href).toBe('/contas/conferencia')
    expect(um.fonte).toBe('conciliacao')
    expect(um.semDia).toBe(true)
    expect(um.agora).toBe(false)
    expect(itensDeConciliacao({ pares: 3, hoje: HOJE })).toHaveLength(1)
    expect(itensDeConciliacao({ pares: 3, hoje: HOJE })[0].titulo).toBe('3 lançamentos parecem repetidos')
  })
})
