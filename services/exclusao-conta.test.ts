import { describe, expect, it } from 'vitest'
import { agendarExclusao, cancelarExclusao, lerSituacaoDaExclusao, type ExclusaoRepo, type PedidoDeExclusao } from './exclusao-conta'
import type { MembroDaFamilia } from '@/lib/privacidade/exclusao'

const AGORA = new Date('2026-12-05T12:00:00Z')
const m = (userId: string, papel: MembroDaFamilia['papel'], criadoEm: string, nome: string | null = null): MembroDaFamilia => ({ userId, papel, criadoEm, nome })

function repoFalso(sobre: Partial<ExclusaoRepo> = {}) {
  const chamadas: string[] = []
  const repo: ExclusaoRepo = {
    papel: async () => 'adulto',
    membrosDaFamilia: async () => [m('u1', 'adulto', '1'), m('f1', 'filho', '2', 'Caio')],
    bancosAutorizadosNaFamilia: async () => 0,
    pedidoAtivo: async () => null,
    agendar: async (u, d) => void chamadas.push(`agendar:${u}:${d.executarEm}:${d.desconectarBancos}`),
    cancelar: async (u) => void chamadas.push(`cancelar:${u}`),
    ...sobre,
  }
  return { repo, chamadas }
}

const ok = { confirmacao: 'EXCLUIR', entendi: true, desconectarBancos: false }

describe('lerSituacaoDaExclusao', () => {
  it('com pedido ativo, mostra o pedido', async () => {
    const pedido: PedidoDeExclusao = { id: 'p', executarEm: '2027-01-04T12:00:00Z', desconectarBancos: false }
    const { repo } = repoFalso({ pedidoAtivo: async () => pedido })
    expect(await lerSituacaoDaExclusao(repo, 'u1')).toEqual({ tipo: 'pedido', pedido })
  })
  it('filho e tablet não pedem', async () => {
    for (const papel of ['filho', 'quadro', null] as const) {
      const { repo } = repoFalso({ papel: async () => papel })
      expect(await lerSituacaoDaExclusao(repo, 'u1'), String(papel)).toEqual({ tipo: 'nao_pode' })
    }
  })
  it('adulto último da casa: a Família passa ao filho e traz o nome dele e os bancos autorizados', async () => {
    const { repo } = repoFalso({ bancosAutorizadosNaFamilia: async () => 2 })
    expect(await lerSituacaoDaExclusao(repo, 'u1')).toMatchObject({ tipo: 'pode_pedir', herdeiroNome: 'Caio', bancosAutorizados: 2, destino: { tipo: 'passa_ao_filho' } })
  })
  it('com outro adulto, a Família segue', async () => {
    const { repo } = repoFalso({ membrosDaFamilia: async () => [m('u1', 'adulto', '1'), m('u2', 'adulto', '2')] })
    expect(await lerSituacaoDaExclusao(repo, 'u1')).toMatchObject({ destino: { tipo: 'familia_segue' }, herdeiroNome: null })
  })
})

describe('agendarExclusao', () => {
  it('grava o pedido com 30 dias de carência e a escolha sobre os bancos', async () => {
    const { repo, chamadas } = repoFalso()
    expect(await agendarExclusao(repo, 'u1', { ...ok, desconectarBancos: true }, AGORA)).toEqual({ ok: true })
    expect(chamadas).toEqual(['agendar:u1:2027-01-04T12:00:00.000Z:true'])
  })
  it('só o valor true desconecta (o que vem do navegador não é confiável)', async () => {
    const { repo, chamadas } = repoFalso()
    await agendarExclusao(repo, 'u1', { ...ok, desconectarBancos: 'true' }, AGORA)
    expect(chamadas[0]).toMatch(/:false$/)
  })
  it('sem a palavra ou sem marcar "entendi", recusa e não grava nada', async () => {
    const { repo, chamadas } = repoFalso()
    for (const entrada of [{ ...ok, confirmacao: 'apagar' }, { ...ok, entendi: false }, { ...ok, entendi: 'sim' }]) {
      const r = await agendarExclusao(repo, 'u1', entrada, AGORA)
      expect(r.ok).toBe(false)
    }
    expect(chamadas).toEqual([])
  })
  it('filho e tablet não pedem', async () => {
    const { repo, chamadas } = repoFalso({ papel: async () => 'filho' })
    const r = await agendarExclusao(repo, 'u1', ok, AGORA)
    expect(r).toMatchObject({ ok: false })
    expect(chamadas).toEqual([])
  })
  it('não pede de novo se já há pedido', async () => {
    const { repo, chamadas } = repoFalso({ pedidoAtivo: async () => ({ id: 'p', executarEm: 'x', desconectarBancos: false }) })
    expect(await agendarExclusao(repo, 'u1', ok, AGORA)).toMatchObject({ ok: false })
    expect(chamadas).toEqual([])
  })
})

describe('cancelarExclusao', () => {
  it('cancela o pedido ativo', async () => {
    const { repo, chamadas } = repoFalso({ pedidoAtivo: async () => ({ id: 'p', executarEm: 'x', desconectarBancos: false }) })
    expect(await cancelarExclusao(repo, 'u1')).toEqual({ ok: true })
    expect(chamadas).toEqual(['cancelar:u1'])
  })
  it('sem pedido, ainda limpa a marca da conta e avisa que não havia o que cancelar', async () => {
    const { repo, chamadas } = repoFalso()
    expect(await cancelarExclusao(repo, 'u1')).toMatchObject({ ok: false })
    expect(chamadas).toEqual(['cancelar:u1'])
  })
})
