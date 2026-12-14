import { describe, expect, it, vi } from 'vitest'
import { lerLeituraDoMuse, receberLeitura, type LeituraGuardada, type LeituraRepo, type NovaLeitura } from './muse-leitura'

const achado = { titulo: 'Renda não entrou', causa: 'Entrou pouco.', acao: 'Conferir a renda.', tela: 'renda' as const, urgente: false }
const ctx = { userId: 'u1', casaId: 'c1', chaveId: 'k1' }
const agora = new Date('2026-12-14T17:00:00Z')

function repoFalso(guardada: LeituraGuardada | null = null) {
  const gravadas: NovaLeitura[] = []
  const repo: LeituraRepo = { gravar: async (l) => void gravadas.push(l), ler: vi.fn(async () => guardada) }
  return { repo, gravadas }
}

describe('receberLeitura', () => {
  it('grava com a pessoa, a casa e a chave do contexto, e vale 7 dias', async () => {
    const { repo, gravadas } = repoFalso()
    const r = await receberLeitura(repo, ctx, { achados: [achado] }, agora)
    expect(r).toEqual({ ok: true, achados: 1, expiraEm: '2026-12-21T17:00:00.000Z' })
    expect(gravadas[0]).toMatchObject({ userId: 'u1', casaId: 'c1', chaveId: 'k1' })
  })
  it('o corpo nunca define quem é a pessoa nem a casa (campo de fora é recusado e nada é gravado)', async () => {
    const { repo, gravadas } = repoFalso()
    const r = await receberLeitura(repo, ctx, { achados: [achado], userId: 'outro' }, agora)
    expect(r.ok).toBe(false)
    expect(gravadas).toEqual([])
  })
  it('leitura inválida devolve 400 com o detalhe e não grava', async () => {
    const { repo, gravadas } = repoFalso()
    const r = await receberLeitura(repo, ctx, { achados: [{ ...achado, tela: 'x' }] }, agora)
    expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    expect(gravadas).toEqual([])
  })
})

describe('lerLeituraDoMuse', () => {
  it('devolve a leitura guardada', async () => {
    const { repo } = repoFalso({ achados: [achado], enviadaEm: '2026-12-14T17:00:00Z', expiraEm: '2026-12-21T17:00:00Z' })
    expect((await lerLeituraDoMuse(repo, 'u1', agora))?.achados).toHaveLength(1)
  })
  it('sem leitura, conteúdo fora do formato ou falha do banco: nulo, sem derrubar a tela', async () => {
    expect(await lerLeituraDoMuse(repoFalso().repo, 'u1', agora)).toBeNull()
    expect(await lerLeituraDoMuse(repoFalso({ achados: [{ titulo: 'x' }] as never, enviadaEm: 'a', expiraEm: 'b' }).repo, 'u1', agora)).toBeNull()
    const quebrado: LeituraRepo = { gravar: async () => {}, ler: async () => { throw new Error('banco') } }
    expect(await lerLeituraDoMuse(quebrado, 'u1', agora)).toBeNull()
  })
})
