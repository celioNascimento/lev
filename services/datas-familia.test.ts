import { describe, expect, it, vi } from 'vitest'
import type { DataDaFamilia } from '@/lib/familia/datas'
import type { MembroGestao } from '@/lib/familia/gestao'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { lerDatasDaGestao, salvarCasamento, salvarDataDoFilho, salvarMinhaData, type DatasGestaoRepo, type MinhaDataRepo } from './datas-familia'

const HOJE = '2026-12-04'
const CASA = 'c0000000-0000-4000-8000-000000000001'
const ADULTO = 'a0000000-0000-4000-8000-000000000001'
const LEO = 'b0000000-0000-4000-8000-000000000002'
const GI = 'a0000000-0000-4000-8000-000000000003'

const membros: MembroGestao[] = [
  { userId: ADULTO, nome: 'Célio', papel: 'adulto', podeGerir: true },
  { userId: GI, nome: 'Giselle', papel: 'adulto', podeGerir: false },
  { userId: LEO, nome: 'Léo', papel: 'filho', podeGerir: false },
]

function minhaRepo(papel: PapelQuadro | null = 'adulto', temPerfil = true): MinhaDataRepo & { gravadas: (DataDaFamilia | null)[] } {
  const gravadas: (DataDaFamilia | null)[] = []
  return { gravadas, papel: async () => papel, gravar: vi.fn(async (d) => { gravadas.push(d); return temPerfil }) }
}

function gestaoRepo(o: { aberto?: boolean; papel?: PapelQuadro; podeGerir?: boolean; semContexto?: boolean; temPerfil?: boolean } = {}) {
  const casamentos: { casaId: string; ator: string; data: DataDaFamilia | null }[] = []
  const pessoas: { userId: string; data: DataDaFamilia | null }[] = []
  const repo: DatasGestaoRepo = {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.semContexto ? null : { casaId: CASA, papel: o.papel ?? 'adulto', podeGerir: o.podeGerir ?? true }),
    membros: async () => membros,
    gravarDataDaPessoa: vi.fn(async (userId, data) => { pessoas.push({ userId, data }); return o.temPerfil ?? true }),
    gravarCasamento: vi.fn(async (casaId, ator, data) => { casamentos.push({ casaId, ator, data }) }),
    datasDosMembros: async () => ({ [LEO]: { dia: 4, mes: 12, ano: 2018 } }),
    casamento: async () => ({ dia: 15, mes: 5, ano: 2012 }),
  }
  return { repo, casamentos, pessoas }
}

describe('salvarMinhaData', () => {
  it('grava a data do adulto (ano opcional)', async () => {
    const r = minhaRepo()
    expect(await salvarMinhaData(r, { dia: '20', mes: '6', ano: '1985' }, HOJE)).toEqual({ ok: true })
    expect(await salvarMinhaData(r, { dia: 20, mes: 6, ano: '' }, HOJE)).toEqual({ ok: true })
    expect(r.gravadas).toEqual([{ dia: 20, mes: 6, ano: 1985 }, { dia: 20, mes: 6, ano: null }])
  })

  it('null tira a data', async () => {
    const r = minhaRepo()
    expect(await salvarMinhaData(r, null, HOJE)).toEqual({ ok: true })
    expect(r.gravadas).toEqual([null])
  })

  it('não grava data inválida', async () => {
    const r = minhaRepo()
    expect((await salvarMinhaData(r, { dia: 31, mes: 4 }, HOJE)).ok).toBe(false)
    expect((await salvarMinhaData(r, { dia: 1, mes: 1, ano: 2030 }, HOJE)).ok).toBe(false)
    expect((await salvarMinhaData(r, 'texto', HOJE)).ok).toBe(false)
    expect((await salvarMinhaData(r, [], HOJE)).ok).toBe(false)
    expect(r.gravadas).toEqual([])
  })

  it('filho e tablet não cadastram a própria data', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const r = minhaRepo(papel)
      const resp = await salvarMinhaData(r, { dia: 1, mes: 1 }, HOJE)
      expect(resp.ok).toBe(false)
      expect(r.gravadas).toEqual([])
    }
  })

  it('papel desconhecido é tratado como adulto (o banco barra o resto)', async () => {
    expect(await salvarMinhaData(minhaRepo(null), { dia: 1, mes: 1 }, HOJE)).toEqual({ ok: true })
  })

  it('sem perfil (nome ainda não escolhido): pede o nome', async () => {
    const resp = await salvarMinhaData(minhaRepo('adulto', false), { dia: 1, mes: 1 }, HOJE)
    expect(resp).toEqual({ ok: false, erro: 'Escolha o seu nome antes de informar o aniversário.' })
  })

  it('erro do banco vira mensagem amigável', async () => {
    const repo: MinhaDataRepo = { papel: async () => 'adulto', gravar: async () => { throw new Error('segredo do banco') } }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const resp = await salvarMinhaData(repo, { dia: 1, mes: 1 }, HOJE)
    expect(resp.ok).toBe(false)
    expect(JSON.stringify(resp)).not.toContain('segredo')
    spy.mockRestore()
  })
})

describe('salvarDataDoFilho', () => {
  it('adulto autorizado grava a data do filho', async () => {
    const { repo, pessoas } = gestaoRepo()
    expect(await salvarDataDoFilho(repo, { filhoId: LEO, data: { dia: '4', mes: '12', ano: '2018' } }, HOJE)).toEqual({ ok: true })
    expect(pessoas).toEqual([{ userId: LEO, data: { dia: 4, mes: 12, ano: 2018 } }])
  })

  it('tira a data com null', async () => {
    const { repo, pessoas } = gestaoRepo()
    expect(await salvarDataDoFilho(repo, { filhoId: LEO, data: null }, HOJE)).toEqual({ ok: true })
    expect(pessoas).toEqual([{ userId: LEO, data: null }])
  })

  it('recusa quem não é adulto autorizado', async () => {
    for (const o of [{ podeGerir: false }, { papel: 'filho' as const }, { papel: 'quadro' as const }, { semContexto: true }]) {
      const { repo, pessoas } = gestaoRepo(o)
      expect((await salvarDataDoFilho(repo, { filhoId: LEO, data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
      expect(pessoas).toEqual([])
    }
  })

  it('com a chave da família desligada, recusa', async () => {
    const { repo, pessoas } = gestaoRepo({ aberto: false })
    expect((await salvarDataDoFilho(repo, { filhoId: LEO, data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
    expect(pessoas).toEqual([])
  })

  it('só filho da própria família (nem adulto, nem desconhecido, nem id torto)', async () => {
    const { repo, pessoas } = gestaoRepo()
    expect((await salvarDataDoFilho(repo, { filhoId: GI, data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
    expect((await salvarDataDoFilho(repo, { filhoId: 'd0000000-0000-4000-8000-0000000000ff', data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
    expect((await salvarDataDoFilho(repo, { filhoId: 'não-é-id', data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
    expect((await salvarDataDoFilho(repo, { filhoId: undefined, data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
    expect(pessoas).toEqual([])
  })

  it('data inválida não chega ao banco', async () => {
    const { repo, pessoas } = gestaoRepo()
    expect((await salvarDataDoFilho(repo, { filhoId: LEO, data: { dia: 30, mes: 2 } }, HOJE)).ok).toBe(false)
    expect(pessoas).toEqual([])
  })

  it('filho sem perfil: avisa', async () => {
    const { repo } = gestaoRepo({ temPerfil: false })
    expect((await salvarDataDoFilho(repo, { filhoId: LEO, data: { dia: 1, mes: 1 } }, HOJE)).ok).toBe(false)
  })
})

describe('salvarCasamento', () => {
  it('adulto autorizado grava na casa dele, com o autor', async () => {
    const { repo, casamentos } = gestaoRepo()
    expect(await salvarCasamento(repo, ADULTO, { dia: 15, mes: 5, ano: 2012 }, HOJE)).toEqual({ ok: true })
    expect(casamentos).toEqual([{ casaId: CASA, ator: ADULTO, data: { dia: 15, mes: 5, ano: 2012 } }])
  })

  it('tira a data com null', async () => {
    const { repo, casamentos } = gestaoRepo()
    expect(await salvarCasamento(repo, ADULTO, null, HOJE)).toEqual({ ok: true })
    expect(casamentos[0].data).toBeNull()
  })

  it('recusa quem não pode gerir e dado inválido', async () => {
    const sem = gestaoRepo({ podeGerir: false })
    expect((await salvarCasamento(sem.repo, GI, { dia: 15, mes: 5 }, HOJE)).ok).toBe(false)
    const ok = gestaoRepo()
    expect((await salvarCasamento(ok.repo, ADULTO, { dia: 0, mes: 5 }, HOJE)).ok).toBe(false)
    expect(sem.casamentos).toEqual([])
    expect(ok.casamentos).toEqual([])
  })
})

describe('lerDatasDaGestao', () => {
  it('junta as datas dos membros e o casamento', async () => {
    const { repo } = gestaoRepo()
    expect(await lerDatasDaGestao(repo, CASA)).toEqual({ porPessoa: { [LEO]: { dia: 4, mes: 12, ano: 2018 } }, casamento: { dia: 15, mes: 5, ano: 2012 } })
  })

  it('falha de leitura não derruba a tela: vem vazio', async () => {
    const { repo } = gestaoRepo()
    repo.datasDosMembros = async () => { throw new Error('x') }
    repo.casamento = async () => { throw new Error('y') }
    expect(await lerDatasDaGestao(repo, CASA)).toEqual({ porPessoa: {}, casamento: null })
  })
})
