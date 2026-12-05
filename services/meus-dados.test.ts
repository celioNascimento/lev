import { describe, expect, it } from 'vitest'
import { MAXIMO_DE_PAGINAS, reunirMeusDados, resumirPorGrupo, TAMANHO_DA_PAGINA, type Linhas, type MeusDadosRepo } from './meus-dados'

const USUARIO = 'u1'
const AGORA = new Date('2026-12-05T10:00:00Z')

function repoFalso(sobre: Partial<MeusDadosRepo> = {}): MeusDadosRepo & { chamadas: string[] } {
  const chamadas: string[] = []
  return {
    chamadas,
    casas: async () => ({ pessoalId: 'meu', familiaIds: ['fam'] }),
    paginaDaCasa: async (t, casaId) => {
      chamadas.push(`casa:${t.tabela}:${casaId}`)
      return t.tabela === 'conexoes_bancarias' ? [{ id: 1, nome: 'Banco', pluggy_item_id: 'segredo' }] : []
    },
    paginaDaPessoa: async (t, usuarioId, casaIds) => {
      chamadas.push(`pessoa:${t.tabela}:${usuarioId}:${casaIds ? casaIds.join(',') : '-'}`)
      return t.tabela === 'assinaturas_push' ? [{ id: 1, endpoint: 'https://x', p256dh: 'a', auth: 'b', criada_em: 'd' }] : []
    },
    email: async () => 'a@b.com',
    ...sobre,
  }
}

describe('reunirMeusDados', () => {
  it('lê o Meu pela casa pessoal e a Família só pelas linhas da pessoa', async () => {
    const repo = repoFalso()
    const arq = await reunirMeusDados(repo, USUARIO, AGORA)
    expect(repo.chamadas).toContain('casa:contas_bancarias:meu')
    expect(repo.chamadas.some((c) => c.startsWith('casa:') && c.endsWith(':fam'))).toBe(false)
    expect(repo.chamadas).toContain('pessoa:quadro_tarefas:u1:fam')
    expect(arq.titular).toEqual({ id: 'u1', email: 'a@b.com' })
    expect(arq.geradoEm).toBe('2026-12-05T10:00:00.000Z')
  })
  it('tira as colunas secretas', async () => {
    const arq = await reunirMeusDados(repoFalso(), USUARIO, AGORA)
    expect(arq.meu.find((s) => s.tabela === 'conexoes_bancarias')?.linhas).toEqual([{ id: 1, nome: 'Banco' }])
    expect(arq.conta.find((s) => s.tabela === 'assinaturas_push')?.linhas).toEqual([{ id: 1, criada_em: 'd' }])
  })
  it('sem casa pessoal ou sem família, não lê essas partes', async () => {
    const repo = repoFalso({ casas: async () => ({ pessoalId: null, familiaIds: [] }) })
    const arq = await reunirMeusDados(repo, USUARIO, AGORA)
    expect(arq.meu).toEqual([])
    expect(arq.familia).toEqual([])
    expect(arq.conta.length).toBeGreaterThan(0)
  })
  it('junta várias páginas até a última vir incompleta', async () => {
    const cheia: Linhas = Array.from({ length: TAMANHO_DA_PAGINA }, (_, i) => ({ id: i }))
    const repo = repoFalso({
      paginaDaCasa: async (t, _c, de) => (t.tabela === 'contas_bancarias' ? (de === 0 ? cheia : [{ id: 'ultima' }]) : []),
    })
    const arq = await reunirMeusDados(repo, USUARIO, AGORA)
    expect(arq.meu.find((s) => s.tabela === 'contas_bancarias')?.total).toBe(TAMANHO_DA_PAGINA + 1)
  })
  it('para com erro se a tabela nunca acaba', async () => {
    const cheia: Linhas = Array.from({ length: TAMANHO_DA_PAGINA }, (_, i) => ({ id: i }))
    const repo = repoFalso({ paginaDaCasa: async () => cheia })
    await expect(reunirMeusDados(repo, USUARIO, AGORA)).rejects.toThrow(/grande demais/)
    expect(MAXIMO_DE_PAGINAS).toBeGreaterThan(0)
  })
  it('traz os avisos do que não entra no arquivo', async () => {
    expect((await reunirMeusDados(repoFalso(), USUARIO, AGORA)).avisos.length).toBeGreaterThan(0)
  })
})

describe('resumirPorGrupo', () => {
  it('soma por grupo e esconde grupo vazio', async () => {
    const resumo = resumirPorGrupo(await reunirMeusDados(repoFalso(), USUARIO, AGORA))
    expect(resumo.find((r) => r.grupo === 'dinheiro')?.total).toBe(1)
    expect(resumo.find((r) => r.grupo === 'conta')?.total).toBe(1)
    expect(resumo.find((r) => r.grupo === 'veiculos')).toBeUndefined()
  })
})
