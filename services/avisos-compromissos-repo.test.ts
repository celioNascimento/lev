import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarAvisosCompromissosRepo } from './avisos-compromissos-repo'

type Resposta = { data?: unknown; error?: { message: string; code?: string } | null }

// Cliente falso: cada tabela devolve o que o teste combinar (cadeia de métodos que também pode ser "await"ada) e registra as chamadas.
function clienteFalso(tabelas: Record<string, Resposta>) {
  const chamadas: { tabela: string; metodo: string; args: unknown[] }[] = []
  const db = {
    from: (tabela: string) => {
      const r = { data: tabelas[tabela]?.data ?? null, error: tabelas[tabela]?.error ?? null }
      const cadeia: object = new Proxy({}, {
        get: (_, metodo: string) => {
          if (metodo === 'then') return (res: (v: unknown) => unknown) => res(r)
          return (...args: unknown[]) => { chamadas.push({ tabela, metodo, args }); return cadeia }
        },
      })
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

const linhaCompromisso = { casa_id: 'casa1', id: 'c1', titulo: 'Cinema', dia: '2026-12-14', hora_inicio: '19:00:00', hora_fim: null, local: null, repete: 'nao', repete_ate: null, so_adultos: false, para_todos: true, criado_por: 'celio', origem: null }

describe('compromissos', () => {
  it('monta o compromisso com os convites e os membros da própria casa', async () => {
    const { db } = clienteFalso({
      casas: { data: [{ id: 'casa1' }] },
      quadro_compromissos: { data: [linhaCompromisso] },
      quadro_convites: { data: [{ casa_id: 'casa1', compromisso_id: 'c1', user_id: 'gih', resposta: 'vou', recado: 'NAO-DEVE-PASSAR' }] },
      casa_membros: { data: [{ casa_id: 'casa1', user_id: 'gih', papel: 'adulto' }, { casa_id: 'casa1', user_id: 'tablet', papel: 'quadro' }] },
    })
    const r = await criarAvisosCompromissosRepo(db).compromissos('2026-12-14', '2026-12-15')
    expect(r).toHaveLength(1)
    expect(r[0].compromisso).toMatchObject({ id: 'c1', titulo: 'Cinema', horaInicio: '19:00' })
    expect(r[0].convites).toEqual([{ compromissoId: 'c1', userId: 'gih', resposta: 'vou', recado: null }])
    expect(r[0].membros.map((m) => [m.userId, m.papel])).toEqual([['gih', 'adulto'], ['tablet', 'quadro']])
    expect(JSON.stringify(r)).not.toContain('NAO-DEVE-PASSAR')
  })

  it('traz os filhos ligados ao compromisso (só os ids; nome da criança nunca)', async () => {
    const { db } = clienteFalso({
      casas: { data: [{ id: 'casa1' }] },
      quadro_compromissos: { data: [linhaCompromisso, { ...linhaCompromisso, id: 'c2', titulo: 'Dentista' }] },
      quadro_convites: { data: [] },
      casa_membros: { data: [{ casa_id: 'casa1', user_id: 'celio', papel: 'adulto' }, { casa_id: 'casa1', user_id: 'leo', papel: 'filho' }] },
      quadro_compromisso_filhos: { data: [{ compromisso_id: 'c2', filho_id: 'leo' }] },
    })
    const r = await criarAvisosCompromissosRepo(db).compromissos('2026-12-14', '2026-12-15')
    expect(r.find((x) => x.compromisso.id === 'c2')?.compromisso.filhos).toEqual(['leo'])
    expect(r.find((x) => x.compromisso.id === 'c1')?.compromisso).not.toHaveProperty('filhos')
  })

  it('banco sem a tabela dos filhos ainda: os compromissos saem como antes; outro erro quebra', async () => {
    const base = { casas: { data: [{ id: 'casa1' }] }, quadro_compromissos: { data: [linhaCompromisso] }, quadro_convites: { data: [] }, casa_membros: { data: [] } }
    const ausente = clienteFalso({ ...base, quadro_compromisso_filhos: { error: { message: 'x', code: '42P01' } } })
    expect(await criarAvisosCompromissosRepo(ausente.db).compromissos('a', 'b')).toHaveLength(1)
    const ruim = clienteFalso({ ...base, quadro_compromisso_filhos: { error: { message: 'boom', code: '500' } } })
    await expect(criarAvisosCompromissosRepo(ruim.db).compromissos('a', 'b')).rejects.toThrow('Falha ao ler os filhos dos compromissos')
  })

  it('sem casa de família ou sem compromissos, devolve vazio', async () => {
    expect(await criarAvisosCompromissosRepo(clienteFalso({ casas: { data: [] } }).db).compromissos('a', 'b')).toEqual([])
    expect(await criarAvisosCompromissosRepo(clienteFalso({ casas: { data: [{ id: 'c' }] }, quadro_compromissos: { data: [] } }).db).compromissos('a', 'b')).toEqual([])
  })

  it('tabela ainda não criada: vazio; outro erro quebra', async () => {
    const ausente = clienteFalso({ casas: { data: [{ id: 'c' }] }, quadro_compromissos: { error: { message: 'x', code: '42P01' } } })
    expect(await criarAvisosCompromissosRepo(ausente.db).compromissos('a', 'b')).toEqual([])
    const ruim = clienteFalso({ casas: { data: [{ id: 'c' }] }, quadro_compromissos: { error: { message: 'boom', code: '500' } } })
    await expect(criarAvisosCompromissosRepo(ruim.db).compromissos('a', 'b')).rejects.toThrow('Falha ao ler os compromissos')
  })
})

describe('preferencias', () => {
  it('lê as linhas guardadas', async () => {
    const { db } = clienteFalso({ avisos_preferencias: { data: [{ user_id: 'gih', contas: false, compromissos: true, casa: true, cartao: true, resumo: true, mostrar_valores: false }] } })
    expect(await criarAvisosCompromissosRepo(db).preferencias()).toEqual(new Map([['gih', { contas: false, compromissos: true, casa: true, cartao: true, resumo: true, valores: false }]]))
  })
  it('sem a tabela, todo mundo usa o padrão (mapa vazio)', async () => {
    const { db } = clienteFalso({ avisos_preferencias: { error: { message: 'x', code: 'PGRST205' } } })
    expect((await criarAvisosCompromissosRepo(db).preferencias()).size).toBe(0)
  })
})

describe('reservar', () => {
  it('grava ignorando duplicados e devolve só o que era novo', async () => {
    const { db, chamadas } = clienteFalso({ avisos_compromissos_enviados: { data: [{ user_id: 'celio', chave: 'k1' }] } })
    const r = await criarAvisosCompromissosRepo(db).reservar([{ userId: 'celio', chave: 'k1' }, { userId: 'gih', chave: 'k1' }])
    expect(r).toEqual([{ userId: 'celio', chave: 'k1' }])
    const upsert = chamadas.find((c) => c.metodo === 'upsert')!
    expect(upsert.args[0]).toEqual([{ user_id: 'celio', chave: 'k1' }, { user_id: 'gih', chave: 'k1' }])
    expect(upsert.args[1]).toEqual({ onConflict: 'user_id,chave', ignoreDuplicates: true })
  })
  it('lista vazia não vai ao banco', async () => {
    const { db, chamadas } = clienteFalso({})
    expect(await criarAvisosCompromissosRepo(db).reservar([])).toEqual([])
    expect(chamadas).toHaveLength(0)
  })
  it('sem a tabela, não avisa (melhor que repetir a cada 5 minutos); outro erro quebra', async () => {
    const ausente = clienteFalso({ avisos_compromissos_enviados: { error: { message: 'x', code: '42P01' } } })
    expect(await criarAvisosCompromissosRepo(ausente.db).reservar([{ userId: 'a', chave: 'b' }])).toEqual([])
    const ruim = clienteFalso({ avisos_compromissos_enviados: { error: { message: 'boom', code: '500' } } })
    await expect(criarAvisosCompromissosRepo(ruim.db).reservar([{ userId: 'a', chave: 'b' }])).rejects.toThrow('Falha ao registrar')
  })
})

describe('apagarEnviosAntes', () => {
  it('apaga o que é anterior ao dia', async () => {
    const { db, chamadas } = clienteFalso({ avisos_compromissos_enviados: {} })
    await criarAvisosCompromissosRepo(db).apagarEnviosAntes('2026-12-07')
    expect(chamadas.find((c) => c.metodo === 'lt')!.args).toEqual(['enviado_em', '2026-12-07T00:00:00Z'])
  })
  it('as chaves de cartão ficam guardadas por mais tempo: a faxina de 7 dias as poupa e uma segunda limpa só as de 120 dias', async () => {
    const { db, chamadas } = clienteFalso({ avisos_compromissos_enviados: {} })
    await criarAvisosCompromissosRepo(db).apagarEnviosAntes('2026-12-07')
    expect(chamadas.find((c) => c.metodo === 'not')!.args).toEqual(['chave', 'like', 'cartao:%'])
    expect(chamadas.find((c) => c.metodo === 'like')!.args).toEqual(['chave', 'cartao:%'])
    const cortes = chamadas.filter((c) => c.metodo === 'lt').map((c) => c.args[1])
    expect(chamadas.filter((c) => c.metodo === 'not').map((c) => c.args[2])).toEqual(['cartao:%', 'manut:%'])
    expect(cortes).toEqual(['2026-12-07T00:00:00Z', '2026-08-16T00:00:00Z', '2025-11-09T00:00:00Z'])
  })
  it('erro real quebra; tabela ausente não', async () => {
    await expect(criarAvisosCompromissosRepo(clienteFalso({ avisos_compromissos_enviados: { error: { message: 'boom', code: '500' } } }).db).apagarEnviosAntes('2026-12-07')).rejects.toThrow('Falha ao limpar')
    await expect(criarAvisosCompromissosRepo(clienteFalso({ avisos_compromissos_enviados: { error: { message: 'x', code: '42P01' } } }).db).apagarEnviosAntes('2026-12-07')).resolves.toBeUndefined()
  })
})
