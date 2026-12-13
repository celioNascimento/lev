import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarAvisosCasaRepo } from './avisos-casa-repo'

type Resposta = { data?: unknown; error?: { message: string; code?: string } | null }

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

describe('criarAvisosCasaRepo', () => {
  it('lê só tarefas por fazer até o dia pedido', async () => {
    const { db, chamadas } = clienteFalso({ quadro_tarefas: { data: [{ casa_id: 'c1', id: 't1', responsavel_id: 'leo', criado_por: null, titulo: 'Dever', materia: null, prazo: '2026-12-14', repete_semanal: false, privada: false, feita_em: null, conferida_em: null }] } })
    const r = await criarAvisosCasaRepo(db).tarefas('2026-12-14')
    expect(r).toEqual([{ casaId: 'c1', tarefa: expect.objectContaining({ responsavelId: 'leo', titulo: 'Dever', prazo: '2026-12-14' }) }])
    expect(chamadas).toEqual(expect.arrayContaining([{ tabela: 'quadro_tarefas', metodo: 'lte', args: ['prazo', '2026-12-14'] }, { tabela: 'quadro_tarefas', metodo: 'is', args: ['feita_em', null] }]))
  })
  it('lê só lembretes por fazer até o dia pedido', async () => {
    const { db, chamadas } = clienteFalso({ quadro_lembretes: { data: [{ casa_id: 'c1', id: 'l1', responsavel_id: 'ana', criado_por: null, titulo: 'Uniforme', dia: '2026-12-14', ancora: '2026-12-14', hora: '07:30:00', repete: 'nao', da_familia: false, feito_em: null }] } })
    const r = await criarAvisosCasaRepo(db).lembretes('2026-12-14')
    expect(r[0]).toMatchObject({ casaId: 'c1', lembrete: { responsavelId: 'ana', titulo: 'Uniforme' } })
    expect(chamadas).toEqual(expect.arrayContaining([{ tabela: 'quadro_lembretes', metodo: 'is', args: ['feito_em', null] }]))
  })
  it('tabela ausente vira lista vazia; outro erro sobe', async () => {
    const { db } = clienteFalso({ quadro_tarefas: { error: { message: 'x', code: '42P01' } }, quadro_lembretes: { error: { message: 'banco fora' } } })
    expect(await criarAvisosCasaRepo(db).tarefas('2026-12-14')).toEqual([])
    await expect(criarAvisosCasaRepo(db).lembretes('2026-12-14')).rejects.toThrow('banco fora')
  })
  it('membros trazem casa, pessoa e papel', async () => {
    const { db } = clienteFalso({ casa_membros: { data: [{ casa_id: 'c1', user_id: 'ana', papel: 'adulto' }, { casa_id: 'c1', user_id: 'tab', papel: 'quadro' }] } })
    expect(await criarAvisosCasaRepo(db).membros()).toEqual([{ casaId: 'c1', userId: 'ana', papel: 'adulto' }, { casaId: 'c1', userId: 'tab', papel: 'quadro' }])
  })
})
