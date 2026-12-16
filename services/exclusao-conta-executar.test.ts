import { describe, expect, it } from 'vitest'
import { executarExclusao, executarVencidas, type ExecutorRepo, type PedidoVencido } from './exclusao-conta-executar'

const pedido: PedidoVencido = { id: 'p1', userId: 'u1', desconectarBancos: true, itensPluggy: ['item-antigo'] }

function repoFalso(sobre: Partial<ExecutorRepo> = {}) {
  const log: string[] = []
  const repo: ExecutorRepo = {
    vencidas: async () => [pedido],
    itensPluggyDoMeu: async () => ['item-meu', 'item-antigo'],
    herdeirosPrevistos: async () => ['h1'],
    guardarItensPluggy: async (id, itens) => void log.push(`guardar:${id}:${itens.join(',')}`),
    limparAceite: async (u) => void log.push(`limparAceite:${u}`),
    executarNoBanco: async (u, d) => {
      log.push(`banco:${u}:${d}`)
      return { familiasApagadas: 1, itensPluggy: ['item-familia'] }
    },
    apagarConta: async (u) => void log.push(`apagar:${u}`),
    concluir: async (id, pend) => void log.push(`concluir:${id}:${pend.join(',')}`),
    ...sobre,
  }
  return { repo, log }
}

describe('executarExclusao', () => {
  it('anota os itens, limpa o aceite do herdeiro, roda o banco, apaga a conta, remove no Pluggy e conclui, nessa ordem', async () => {
    const { repo, log } = repoFalso()
    const removidos: string[] = []
    const r = await executarExclusao(repo, pedido, async (i) => void removidos.push(i))
    expect(log).toEqual([
      'guardar:p1:item-antigo,item-meu',
      'limparAceite:h1',
      'banco:u1:true',
      'guardar:p1:item-antigo,item-meu,item-familia',
      'apagar:u1',
      'concluir:p1:',
    ])
    expect(removidos).toEqual(['item-antigo', 'item-meu', 'item-familia'])
    expect(r.pendentes).toEqual([])
  })
  it('item que o Pluggy não conseguiu remover fica anotado para remoção manual, e a exclusão conclui', async () => {
    const { repo, log } = repoFalso()
    const r = await executarExclusao(repo, pedido, async (i) => {
      if (i === 'item-meu') throw new Error('Pluggy fora do ar')
    })
    expect(r.pendentes).toEqual(['item-meu'])
    expect(log.at(-1)).toBe('concluir:p1:item-meu')
  })
  it('se o banco falhar, não apaga a conta nem conclui (o pedido segue pendente)', async () => {
    const { repo, log } = repoFalso({ executarNoBanco: async () => { throw new Error('falhou') } })
    await expect(executarExclusao(repo, pedido, async () => undefined)).rejects.toThrow('falhou')
    expect(log.some((l) => l.startsWith('apagar') || l.startsWith('concluir'))).toBe(false)
  })
  it('sem família nem itens novos, não regrava os itens', async () => {
    const { repo, log } = repoFalso({ executarNoBanco: async () => ({ familiasApagadas: 0, itensPluggy: [] }), herdeirosPrevistos: async () => [] })
    await executarExclusao(repo, pedido, async () => undefined)
    expect(log.filter((l) => l.startsWith('guardar'))).toHaveLength(1)
    expect(log.some((l) => l.startsWith('limparAceite'))).toBe(false)
  })
})

describe('executarVencidas', () => {
  it('conta concluídas e falhas, e um pedido com problema não trava os outros', async () => {
    const dois: PedidoVencido[] = [{ ...pedido, id: 'a', userId: 'ua' }, { ...pedido, id: 'b', userId: 'ub' }]
    const { repo, log } = repoFalso({
      vencidas: async () => dois,
      executarNoBanco: async (u) => {
        if (u === 'ua') throw new Error('falhou')
        return { familiasApagadas: 0, itensPluggy: [] }
      },
    })
    const resumo = await executarVencidas(repo, async () => { throw new Error('sem Pluggy') }, new Date())
    expect(resumo).toEqual({ vencidas: 2, concluidas: 1, falhas: 1, itensPendentes: 2 })
    expect(log).toContain('apagar:ub')
    expect(log).not.toContain('apagar:ua')
  })
  it('sem vencidas, não faz nada', async () => {
    const { repo } = repoFalso({ vencidas: async () => [] })
    expect(await executarVencidas(repo, async () => undefined, new Date())).toEqual({ vencidas: 0, concluidas: 0, falhas: 0, itensPendentes: 0 })
  })
})

describe('executarExclusao com filhos sem acesso', () => {
  it('apaga o login bloqueado de cada dormente que saiu com a Família, antes de apagar a conta da pessoa', async () => {
    const { repo, log } = repoFalso({ executarNoBanco: async () => ({ familiasApagadas: 1, itensPluggy: [], dormentesApagados: ['d1', 'd2'] }), herdeirosPrevistos: async () => [] })
    await executarExclusao(repo, pedido, async () => {})
    const apagados = log.filter((l) => l.startsWith('apagar:'))
    expect(apagados).toEqual(['apagar:d1', 'apagar:d2', 'apagar:u1'])
  })
  it('falha ao apagar um dormente não trava a exclusão da conta', async () => {
    const { repo, log } = repoFalso({
      executarNoBanco: async () => ({ familiasApagadas: 1, itensPluggy: [], dormentesApagados: ['d1'] }),
      herdeirosPrevistos: async () => [],
      apagarConta: async (u) => {
        if (u === 'd1') throw new Error('x')
        log.push(`apagar:${u}`)
      },
    })
    await executarExclusao(repo, pedido, async () => {})
    expect(log).toContain('apagar:u1')
  })
})
