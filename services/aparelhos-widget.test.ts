import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ERRO_APARELHO_LIMITE, ERRO_APARELHO_NAO_ACHEI, ERRO_APARELHO_SEM_PERMISSAO } from '@/lib/widget/aparelhos'
import { aparelhoEstaAtivo, desconectarEsteAparelho, listarAparelhos, registrarAparelho, revogarAparelho, type AparelhosRepo, type LinhaDoAparelho, type PapelDoAparelho } from './aparelhos-widget'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const AGORA = new Date('2026-12-09T12:00:00Z')

// Banco falso em memória: guarda as linhas e anota as chamadas que importam.
function criarFalso(papeis: Record<string, PapelDoAparelho> = {}, familia: Record<string, { id: string; nome: string | null }[]> = {}) {
  let proximo = 100
  const linhas: LinhaDoAparelho[] = []
  const encerradas: [string, string][] = []
  const falhas = { encerrar: false }
  const repo: AparelhosRepo = {
    porSessao: async (s) => linhas.find((l) => l.sessaoId === s) ?? null,
    porId: async (id) => linhas.find((l) => l.id === id) ?? null,
    ativosDe: async (ids) => linhas.filter((l) => ids.includes(l.userId) && !l.revogadoEm),
    contarAtivos: async (u) => linhas.filter((l) => l.userId === u && !l.revogadoEm).length,
    criar: async (d) => {
      linhas.push({ id: uuid(proximo++), userId: d.userId, sessaoId: d.sessaoId, nome: d.nome, modelo: d.modelo, criadoEm: AGORA.toISOString(), ultimoAcessoEm: AGORA.toISOString(), revogadoEm: null, revogadoPor: null, avisoVistoEm: null })
    },
    gravarAcesso: async (id, q) => {
      const l = linhas.find((x) => x.id === id)
      if (l) l.ultimoAcessoEm = q
    },
    marcarRevogado: async (id, por, q) => {
      const l = linhas.find((x) => x.id === id)
      if (l) Object.assign(l, { revogadoEm: q, revogadoPor: por })
    },
    apagar: async (id) => {
      const i = linhas.findIndex((x) => x.id === id)
      if (i >= 0) linhas.splice(i, 1)
    },
    apagarRevogadosAntigos: async (u, antes) => {
      for (let i = linhas.length - 1; i >= 0; i--) if (linhas[i].userId === u && linhas[i].revogadoEm && linhas[i].revogadoEm! < antes) linhas.splice(i, 1)
    },
    avisosPendentes: async (u) => linhas.filter((l) => l.userId === u && l.revogadoEm && !l.avisoVistoEm && l.revogadoPor !== u),
    marcarAvisosVistos: async (ids, q) => {
      for (const l of linhas) if (ids.includes(l.id)) l.avisoVistoEm = q
    },
    encerrarSessao: async (u, s) => {
      if (falhas.encerrar) throw new Error('rpc caiu')
      encerradas.push([u, s])
    },
    papel: async (u) => papeis[u] ?? null,
    pessoasDaFamilia: async (u) => familia[u] ?? [],
    nomes: async (ids) => new Map(ids.flatMap((id) => (id === 'ana' ? [[id, 'Ana'] as [string, string]] : []))),
  }
  return { repo, linhas, encerradas, falhas }
}

describe('registrarAparelho', () => {
  it('registra com o nome limpo e não devolve aviso quando não há', async () => {
    const f = criarFalso()
    expect(await registrarAparelho(f.repo, 'u1', uuid(1), { nome: ' Celular ', modelo: 'Pixel 8' }, AGORA)).toEqual({ ok: true, avisos: [] })
    expect(f.linhas).toHaveLength(1)
    expect(f.linhas[0]).toMatchObject({ userId: 'u1', sessaoId: uuid(1), nome: 'Celular', modelo: 'Pixel 8' })
  })

  it('sem id de sessão ou sem nome: recusa e não grava', async () => {
    const f = criarFalso()
    expect(await registrarAparelho(f.repo, 'u1', null, { nome: 'A' }, AGORA)).toMatchObject({ ok: false, motivo: 'sessao' })
    expect(await registrarAparelho(f.repo, 'u1', uuid(1), { nome: '  ' }, AGORA)).toMatchObject({ ok: false, motivo: 'nome' })
    expect(f.linhas).toHaveLength(0)
  })

  it('o sexto aparelho é recusado; revogado não conta no limite', async () => {
    const f = criarFalso()
    for (let i = 1; i <= 5; i++) await registrarAparelho(f.repo, 'u1', uuid(i), { nome: `A${i}` }, AGORA)
    expect(await registrarAparelho(f.repo, 'u1', uuid(6), { nome: 'A6' }, AGORA)).toEqual({ ok: false, motivo: 'limite', erro: ERRO_APARELHO_LIMITE })
    f.linhas[0].revogadoEm = AGORA.toISOString()
    f.linhas[0].revogadoPor = 'u1'
    expect((await registrarAparelho(f.repo, 'u1', uuid(6), { nome: 'A6' }, AGORA)).ok).toBe(true)
  })

  it('repetir o registro da mesma sessão não cria outro aparelho', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    expect((await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)).ok).toBe(true)
    expect(f.linhas).toHaveLength(1)
  })

  it('sessão que é de outra pessoa ou já foi revogada: recusa', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    expect(await registrarAparelho(f.repo, 'u2', uuid(1), { nome: 'B' }, AGORA)).toMatchObject({ ok: false, motivo: 'sessao' })
    f.linhas[0].revogadoEm = AGORA.toISOString()
    expect(await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)).toMatchObject({ ok: false, motivo: 'sessao' })
  })

  it('devolve o aviso de quem teve o aparelho cortado por outra pessoa, uma vez só', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'Celular' }, AGORA)
    Object.assign(f.linhas[0], { revogadoEm: '2026-12-08T10:00:00Z', revogadoPor: 'ana' })
    const r = await registrarAparelho(f.repo, 'u1', uuid(2), { nome: 'Novo' }, AGORA)
    expect(r).toEqual({ ok: true, avisos: ['O aparelho "Celular" foi desconectado por Ana.'] })
    expect(await registrarAparelho(f.repo, 'u1', uuid(3), { nome: 'Outro' }, AGORA)).toEqual({ ok: true, avisos: [] })
  })

  it('apaga os revogados com mais de 30 dias da própria pessoa', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'Velho' }, AGORA)
    Object.assign(f.linhas[0], { revogadoEm: '2026-10-01T00:00:00Z', revogadoPor: 'ana' })
    await registrarAparelho(f.repo, 'u1', uuid(2), { nome: 'Novo' }, AGORA)
    expect(f.linhas.map((l) => l.nome)).toEqual(['Novo'])
  })
})

describe('aparelhoEstaAtivo', () => {
  it('sem id, sem registro ou revogado: não está ativo', async () => {
    const f = criarFalso()
    expect(await aparelhoEstaAtivo(f.repo, null, AGORA)).toBe(false)
    expect(await aparelhoEstaAtivo(f.repo, uuid(1), AGORA)).toBe(false)
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    expect(await aparelhoEstaAtivo(f.repo, uuid(1), AGORA)).toBe(true)
    f.linhas[0].revogadoEm = AGORA.toISOString()
    expect(await aparelhoEstaAtivo(f.repo, uuid(1), AGORA)).toBe(false)
  })

  it('grava o último acesso só depois de 10 minutos, e uma falha ao gravar não derruba a leitura', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    await aparelhoEstaAtivo(f.repo, uuid(1), new Date('2026-12-09T12:05:00Z'))
    expect(f.linhas[0].ultimoAcessoEm).toBe(AGORA.toISOString())
    await aparelhoEstaAtivo(f.repo, uuid(1), new Date('2026-12-09T12:11:00Z'))
    expect(f.linhas[0].ultimoAcessoEm).toBe('2026-12-09T12:11:00.000Z')
    f.repo.gravarAcesso = async () => {
      throw new Error('banco caiu')
    }
    expect(await aparelhoEstaAtivo(f.repo, uuid(1), new Date('2026-12-09T13:00:00Z'))).toBe(true)
  })
})

describe('desconectarEsteAparelho', () => {
  it('apaga o registro e encerra a sessão', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    await desconectarEsteAparelho(f.repo, 'u1', uuid(1))
    expect(f.linhas).toHaveLength(0)
    expect(f.encerradas).toEqual([['u1', uuid(1)]])
  })
  it('sessão de outra pessoa ou sem registro: não faz nada', async () => {
    const f = criarFalso()
    await registrarAparelho(f.repo, 'u1', uuid(1), { nome: 'A' }, AGORA)
    await desconectarEsteAparelho(f.repo, 'u2', uuid(1))
    await desconectarEsteAparelho(f.repo, 'u1', null)
    await desconectarEsteAparelho(f.repo, 'u1', uuid(9))
    expect(f.linhas).toHaveLength(1)
    expect(f.encerradas).toEqual([])
  })
})

describe('listarAparelhos', () => {
  let f: ReturnType<typeof criarFalso>
  beforeEach(async () => {
    f = criarFalso({ adulto1: 'adulto', filho1: 'filho' }, { adulto1: [{ id: 'filho1', nome: 'Léo' }] })
    await registrarAparelho(f.repo, 'adulto1', uuid(1), { nome: 'Meu celular' }, AGORA)
    await registrarAparelho(f.repo, 'filho1', uuid(2), { nome: 'Celular do Léo' }, AGORA)
    await registrarAparelho(f.repo, 'estranho', uuid(3), { nome: 'De fora' }, AGORA)
  })
  it('adulto vê os próprios e os da família, e nada de fora', async () => {
    const lista = await listarAparelhos(f.repo, 'adulto1')
    expect(lista.map((a) => [a.nome, a.meu, a.donoNome, a.podeDesconectar])).toEqual([
      ['Meu celular', true, null, true],
      ['Celular do Léo', false, 'Léo', true],
    ])
  })
  it('filho vê só os próprios', async () => {
    const lista = await listarAparelhos(f.repo, 'filho1')
    expect(lista.map((a) => a.nome)).toEqual(['Celular do Léo'])
  })
})

describe('revogarAparelho', () => {
  let f: ReturnType<typeof criarFalso>
  beforeEach(async () => {
    f = criarFalso({ adulto1: 'adulto', filho1: 'filho', estranho: 'adulto' }, { adulto1: [{ id: 'filho1', nome: 'Léo' }], estranho: [] })
    await registrarAparelho(f.repo, 'filho1', uuid(2), { nome: 'Celular do Léo' }, AGORA)
  })
  const idDoFilho = () => f.linhas[0].id

  it('adulto da família revoga: marca quem revogou e derruba a sessão', async () => {
    expect(await revogarAparelho(f.repo, 'adulto1', idDoFilho(), AGORA)).toEqual({ ok: true })
    expect(f.linhas[0]).toMatchObject({ revogadoPor: 'adulto1', revogadoEm: AGORA.toISOString() })
    expect(f.encerradas).toEqual([['filho1', uuid(2)]])
    expect(await aparelhoEstaAtivo(f.repo, uuid(2), AGORA)).toBe(false)
  })
  it('a própria pessoa revoga e o registro some (sem aviso a ninguém)', async () => {
    expect(await revogarAparelho(f.repo, 'filho1', idDoFilho(), AGORA)).toEqual({ ok: true })
    expect(f.linhas).toHaveLength(0)
    expect(f.encerradas).toHaveLength(1)
  })
  it('adulto de fora da família não revoga', async () => {
    expect(await revogarAparelho(f.repo, 'estranho', idDoFilho(), AGORA)).toEqual({ ok: false, erro: ERRO_APARELHO_SEM_PERMISSAO })
    expect(f.encerradas).toEqual([])
    expect(f.linhas[0].revogadoEm).toBeNull()
  })
  it('id que não é uuid ou não existe: não achei', async () => {
    expect(await revogarAparelho(f.repo, 'adulto1', "1' or '1'='1", AGORA)).toEqual({ ok: false, erro: ERRO_APARELHO_NAO_ACHEI })
    expect(await revogarAparelho(f.repo, 'adulto1', uuid(999), AGORA)).toEqual({ ok: false, erro: ERRO_APARELHO_NAO_ACHEI })
  })
  it('se derrubar a sessão falhar, o aparelho já fica bloqueado e tentar de novo repete só essa parte', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    f.falhas.encerrar = true
    const r = await revogarAparelho(f.repo, 'adulto1', idDoFilho(), AGORA)
    expect(r.ok).toBe(false)
    expect(await aparelhoEstaAtivo(f.repo, uuid(2), AGORA)).toBe(false)
    f.falhas.encerrar = false
    expect(await revogarAparelho(f.repo, 'adulto1', idDoFilho(), AGORA)).toEqual({ ok: true })
    expect(f.encerradas).toEqual([['filho1', uuid(2)]])
  })
})
