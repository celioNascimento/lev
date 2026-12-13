import { describe, expect, it, vi } from 'vitest'
import type { ContaComCasa } from '@/lib/financas/contas-a-pagar-push'
import { desligarAviso, enviarAvisosDeContas, ligarAviso, validarAssinatura, type Assinatura, type AssinaturasRepo, type AvisosRepo, type Enviar } from './push'

const conta = (id: string, nome: string, casaId: string, dia: number): ContaComCasa => ({
  id, nome, casaId, grupo: 'Moradia', sub: null, recorrencia: 'mensal', dia, mes: null, dataAvulsa: null, valorEstimado: 100, inicio: '2026-12', fim: null, noCartao: false, transacaoOrigemId: null,
})
const cel = (id: string, userId: string): Assinatura => ({ id, userId, endpoint: `https://push.exemplo/${id}`, p256dh: 'p', auth: 'a' })

function repoFalso(o: Partial<AvisosRepo> = {}): AvisosRepo & { removidas: string[][] } {
  const removidas: string[][] = []
  return {
    contas: async () => [conta('luz', 'Luz', 'familia', 10), conta('academia', 'Academia', 'pessoal-celio', 10)],
    pagamentos: async () => [],
    membros: async () => [
      { userId: 'celio', casaId: 'familia' }, { userId: 'celio', casaId: 'pessoal-celio' },
      { userId: 'gih', casaId: 'familia' }, { userId: 'gih', casaId: 'pessoal-gih' },
    ],
    assinaturas: async () => [cel('c1', 'celio'), cel('g1', 'gih')],
    removerAssinaturas: async (ids) => { removidas.push(ids) },
    removidas,
    ...o,
  }
}

describe('enviarAvisosDeContas', () => {
  it('cada pessoa recebe só o que é dela: a família chega nos dois e o "Meu" só no dono', async () => {
    const enviadas: [string, string][] = []
    const enviar: Enviar = async (a, aviso) => { enviadas.push([a.userId, aviso.corpo]); return 'ok' }
    const r = await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10')
    expect(enviadas).toEqual([['celio', 'Vencem hoje: Academia, Luz'], ['gih', 'Vence hoje: Luz']])
    expect(r).toMatchObject({ itens: 2, pessoas: 2, enviados: 2, expiradas: 0, falhas: 0 })
  })

  it('só cartão no resumo: manda o aviso mesmo sem contas, só para quem tem frases', async () => {
    const enviadas: [string, string][] = []
    const enviar: Enviar = async (a, aviso) => { enviadas.push([a.userId, aviso.corpo]); return 'ok' }
    const extras = { itens: new Map(), contasDesligadas: new Set<string>(), valoresDesligados: new Set<string>(), cartao: new Map([['gih', ['Nubank em 85% do limite']]]) }
    const r = await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-03', extras)
    expect(enviadas).toEqual([['gih', 'Cartão: Nubank em 85% do limite']])
    expect(r).toMatchObject({ pessoas: 1, enviados: 1 })
  })

  it('só vencimento de veículo no resumo: manda o aviso mesmo sem contas, só para quem tem frases', async () => {
    const enviadas: [string, string][] = []
    const enviar: Enviar = async (a, aviso) => { enviadas.push([a.userId, aviso.corpo]); return 'ok' }
    const extras = { itens: new Map(), contasDesligadas: new Set<string>(), valoresDesligados: new Set<string>(), vencimentos: new Map([['celio', ['IPVA · Gol vence em 7 dias']]]) }
    const r = await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-03', extras)
    expect(enviadas).toEqual([['celio', 'Vencimentos: IPVA · Gol vence em 7 dias']])
    expect(r).toMatchObject({ pessoas: 1, enviados: 1 })
  })

  it('sem nada para avisar, nem consulta membros e assinaturas nem envia', async () => {
    const membros = vi.fn(async () => [])
    const assinaturas = vi.fn(async () => [])
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const r = await enviarAvisosDeContas(repoFalso({ membros, assinaturas }), enviar, '2026-12-03')
    expect(r.itens).toBe(0)
    expect(enviar).not.toHaveBeenCalled()
    expect(membros).not.toHaveBeenCalled()
    expect(assinaturas).not.toHaveBeenCalled()
  })

  it('conta paga não gera aviso', async () => {
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const repo = repoFalso({ pagamentos: async () => [
      { contaId: 'luz', competencia: '2026-12', valorReal: 100, pagoEm: '2026-12-08', forma: 'banco', transacaoId: null },
      { contaId: 'academia', competencia: '2026-12', valorReal: 100, pagoEm: '2026-12-08', forma: 'banco', transacaoId: null },
    ] })
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10')
    expect(r.itens).toBe(0)
    expect(enviar).not.toHaveBeenCalled()
  })

  it('pessoa sem o aviso ligado (sem assinatura) não recebe, e quem não é de nenhuma casa também não', async () => {
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const repo = repoFalso({ assinaturas: async () => [cel('x1', 'estranho'), cel('g1', 'gih')] })
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10')
    expect(enviar).toHaveBeenCalledTimes(1)
    expect(r.pessoas).toBe(1)
  })

  it('manda para todos os celulares da pessoa', async () => {
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const repo = repoFalso({ assinaturas: async () => [cel('g1', 'gih'), cel('g2', 'gih')] })
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10')
    expect(enviar).toHaveBeenCalledTimes(2)
    expect(r).toMatchObject({ pessoas: 1, enviados: 2 })
  })

  it('assinatura expirada é removida; falha comum não remove e não derruba as outras', async () => {
    const repo = repoFalso({ assinaturas: async () => [cel('c1', 'celio'), cel('c2', 'celio'), cel('g1', 'gih')] })
    const enviar: Enviar = async (a) => (a.id === 'c1' ? 'expirada' : a.id === 'c2' ? 'falhou' : 'ok')
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10')
    expect(r).toMatchObject({ enviados: 1, expiradas: 1, falhas: 1 })
    expect(repo.removidas).toEqual([['c1']])
  })

  it('um envio que lança erro conta como falha e segue com os outros', async () => {
    const enviar: Enviar = async (a) => { if (a.userId === 'celio') throw new Error('rede'); return 'ok' }
    const r = await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10')
    expect(r).toMatchObject({ enviados: 1, falhas: 1 })
  })

  it('o texto enviado nunca leva valor', async () => {
    const corpos: string[] = []
    await enviarAvisosDeContas(repoFalso(), async (_a, aviso) => { corpos.push(aviso.corpo); return 'ok' }, '2026-12-10')
    for (const c of corpos) expect(c).not.toMatch(/R\$|\d/)
  })
})

describe('validarAssinatura', () => {
  const boa = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'chave', auth: 'segredo' }

  it('aceita endereço https com as duas chaves', () => {
    expect(validarAssinatura(boa)).toEqual({ ok: true, valor: boa })
  })

  it.each([
    ['http', { ...boa, endpoint: 'http://exemplo.com/x' }],
    ['lixo', { ...boa, endpoint: 'isto não é endereço' }],
    ['javascript', { ...boa, endpoint: 'javascript:alert(1)' }],
    ['vazio', { ...boa, endpoint: '' }],
    ['gigante', { ...boa, endpoint: `https://x.com/${'a'.repeat(1001)}` }],
    ['sem p256dh', { ...boa, p256dh: '' }],
    ['sem auth', { ...boa, auth: undefined }],
    ['auth número', { ...boa, auth: 5 }],
  ])('recusa %s', (_nome, entrada) => {
    expect(validarAssinatura(entrada).ok).toBe(false)
  })
})

describe('ligarAviso e desligarAviso', () => {
  const fake = (): AssinaturasRepo & { guardadas: unknown[]; removidas: unknown[] } => {
    const guardadas: unknown[] = []
    const removidas: unknown[] = []
    return { guardar: async (u, a) => { guardadas.push([u, a]) }, remover: async (u, e) => { removidas.push([u, e]) }, guardadas, removidas }
  }
  const boa = { endpoint: 'https://push.exemplo/1', p256dh: 'p', auth: 'a' }

  it('liga guardando para a pessoa logada', async () => {
    const repo = fake()
    expect(await ligarAviso(repo, 'celio', boa)).toEqual({ ok: true })
    expect(repo.guardadas).toEqual([['celio', boa]])
  })

  it('não grava nada se a assinatura é inválida', async () => {
    const repo = fake()
    expect((await ligarAviso(repo, 'celio', { ...boa, endpoint: 'http://x.com' })).ok).toBe(false)
    expect(repo.guardadas).toEqual([])
  })

  it('erro do banco vira mensagem amigável, sem vazar detalhe', async () => {
    const repo: AssinaturasRepo = { guardar: async () => { throw new Error('duplicate key value violates ...') }, remover: async () => {} }
    const r = await ligarAviso(repo, 'celio', boa)
    expect(r).toEqual({ ok: false, erro: 'Não consegui ligar o aviso agora. Tente de novo.' })
  })

  it('desliga só o endereço da própria pessoa', async () => {
    const repo = fake()
    expect(await desligarAviso(repo, 'gih', 'https://push.exemplo/1')).toEqual({ ok: true })
    expect(repo.removidas).toEqual([['gih', 'https://push.exemplo/1']])
  })

  it('desligar com endereço vazio ou estranho é recusado', async () => {
    const repo = fake()
    expect((await desligarAviso(repo, 'gih', '')).ok).toBe(false)
    expect((await desligarAviso(repo, 'gih', 42)).ok).toBe(false)
    expect(repo.removidas).toEqual([])
  })
})

describe('enviarAvisosDeContas com o resumo da manhã', () => {
  const coletar = () => {
    const enviadas: [string, string][] = []
    const enviar: Enviar = async (a, aviso) => { enviadas.push([a.userId, aviso.corpo]); return 'ok' }
    return { enviadas, enviar }
  }

  it('junta compromissos e contas num aviso só', async () => {
    const { enviadas, enviar } = coletar()
    const extras = { itens: new Map([['gih', [{ titulo: 'Cinema', hora: '19:00' }]]]), contasDesligadas: new Set<string>(), valoresDesligados: new Set<string>() }
    await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10', extras)
    expect(enviadas).toEqual([['celio', 'Vencem hoje: Academia, Luz'], ['gih', 'Hoje: Cinema 19h · Vence hoje: Luz']])
  })

  it('sem contas no dia, os compromissos saem sozinhos', async () => {
    const { enviadas, enviar } = coletar()
    const extras = { itens: new Map([['gih', [{ titulo: 'Dentista', hora: '10:30' }]]]), contasDesligadas: new Set<string>(), valoresDesligados: new Set<string>() }
    const r = await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-03', extras)
    expect(enviadas).toEqual([['gih', 'Hoje: Dentista 10h30']])
    expect(r.pessoas).toBe(1)
  })

  it('quem desligou as contas recebe só os compromissos; sem compromissos, nada', async () => {
    const { enviadas, enviar } = coletar()
    const extras = { itens: new Map([['gih', [{ titulo: 'Cinema', hora: '19:00' }]]]), contasDesligadas: new Set(['gih', 'celio']), valoresDesligados: new Set<string>() }
    await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10', extras)
    expect(enviadas).toEqual([['gih', 'Hoje: Cinema 19h']])
  })

  it('sem extras, o aviso é igual ao de sempre', async () => {
    const { enviadas, enviar } = coletar()
    await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10')
    expect(enviadas).toEqual([['celio', 'Vencem hoje: Academia, Luz'], ['gih', 'Vence hoje: Luz']])
  })
})

describe('enviarAvisosDeContas com tarefas e lembretes', () => {
  const casa = new Map([['gih', { tarefas: [{ titulo: 'Dever', hora: null }], lembretes: [], atrasados: 1 }]])
  it('junta a casa no aviso das 8h, mesmo sem nenhuma conta', async () => {
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const repo = repoFalso({ contas: async () => [] })
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10', { itens: new Map(), contasDesligadas: new Set(), valoresDesligados: new Set(), casa })
    expect(r).toMatchObject({ pessoas: 1, enviados: 1 })
    expect(enviar.mock.calls[0][0].userId).toBe('gih')
    expect(enviar.mock.calls[0][1].corpo).toBe('Tarefas: Dever · 1 em atraso')
  })
  it('sem a parte da casa, nada muda', async () => {
    const enviar = vi.fn<Enviar>(async () => 'ok')
    const r = await enviarAvisosDeContas(repoFalso({ contas: async () => [] }), enviar, '2026-12-10', { itens: new Map(), contasDesligadas: new Set(), valoresDesligados: new Set() })
    expect(r.pessoas).toBe(0)
  })
})

describe('enviarAvisosDeContas com valores', () => {
  const adultos = [
    { userId: 'celio', casaId: 'familia', papel: 'adulto' as const }, { userId: 'celio', casaId: 'pessoal-celio', papel: 'adulto' as const },
    { userId: 'gih', casaId: 'familia', papel: 'adulto' as const }, { userId: 'leo', casaId: 'familia', papel: 'filho' as const },
  ]
  const comTodos = () => repoFalso({ membros: async () => adultos, assinaturas: async () => [cel('c1', 'celio'), cel('g1', 'gih'), cel('l1', 'leo')] })
  const coletar = () => {
    const enviadas: [string, string][] = []
    const enviar: Enviar = async (a, aviso) => { enviadas.push([a.userId, aviso.corpo]); return 'ok' }
    return { enviadas, enviar }
  }
  const extras = (valoresDesligados: string[] = []) => ({ itens: new Map(), contasDesligadas: new Set<string>(), valoresDesligados: new Set(valoresDesligados) })

  it('adulto com a chave ligada recebe o valor; quem desligou, só os nomes; filho não recebe o aviso de contas', async () => {
    const { enviadas, enviar } = coletar()
    await enviarAvisosDeContas(comTodos(), enviar, '2026-12-10', extras(['gih']))
    expect(enviadas).toEqual([
      ['celio', 'Vencem hoje: Academia R$ 100,00, Luz R$ 100,00'],
      ['gih', 'Vence hoje: Luz'],
    ])
  })

  it('filho e tablet da casa nunca recebem o aviso de contas', async () => {
    const { enviadas, enviar } = coletar()
    const membros = [{ userId: 'gih', casaId: 'familia', papel: 'adulto' as const }, { userId: 'leo', casaId: 'familia', papel: 'filho' as const }, { userId: 'tab', casaId: 'familia', papel: 'quadro' as const }]
    const repo = repoFalso({ membros: async () => membros, assinaturas: async () => [cel('g1', 'gih'), cel('l1', 'leo'), cel('t1', 'tab')] })
    const r = await enviarAvisosDeContas(repo, enviar, '2026-12-10', extras())
    expect(enviadas.map(([u]) => u)).toEqual(['gih'])
    expect(r.pessoas).toBe(1)
  })

  it('adulto numa casa e filho em outra recebe só as contas da casa onde é adulto', async () => {
    const { enviadas, enviar } = coletar()
    const membros = [{ userId: 'x', casaId: 'familia', papel: 'adulto' as const }, { userId: 'x', casaId: 'outra', papel: 'filho' as const }]
    const repo = repoFalso({ membros: async () => membros, assinaturas: async () => [cel('x1', 'x')] })
    await enviarAvisosDeContas(repo, enviar, '2026-12-10', extras())
    expect(enviadas).toHaveLength(1)
  })

  it('sem as preferências lidas (sem extras), nenhum aviso leva valor', async () => {
    const { enviadas, enviar } = coletar()
    await enviarAvisosDeContas(comTodos(), enviar, '2026-12-10')
    expect(enviadas.every(([, corpo]) => !corpo.includes('R$'))).toBe(true)
  })

  it('sem o papel da pessoa, não leva valor', async () => {
    const { enviadas, enviar } = coletar()
    await enviarAvisosDeContas(repoFalso(), enviar, '2026-12-10', extras())
    expect(enviadas.every(([, corpo]) => !corpo.includes('R$'))).toBe(true)
  })

  it('quem é filho em alguma casa nunca recebe valor, mesmo adulto em outra', async () => {
    const { enviadas, enviar } = coletar()
    const membros = [{ userId: 'x', casaId: 'familia', papel: 'adulto' as const }, { userId: 'x', casaId: 'outra', papel: 'filho' as const }]
    await enviarAvisosDeContas(repoFalso({ membros: async () => membros, assinaturas: async () => [cel('x1', 'x')] }), enviar, '2026-12-10', extras())
    expect(enviadas.every(([, corpo]) => !corpo.includes('R$'))).toBe(true)
  })
})
