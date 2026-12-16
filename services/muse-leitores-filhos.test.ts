import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { lerAgendaDoMuse, lerAtencaoDoMuse } from './muse-leitores'

// Banco falso de SERVIÇO (a chave do Muse não tem login, então o banco não esconde nada sozinho): devolve as linhas dadas por tabela.
function bancoDeServico(tabelas: Record<string, Record<string, unknown>[]>) {
  return {
    from: (tabela: string) => {
      const q: Record<string, unknown> = {}
      const r = { data: tabelas[tabela] ?? [], error: null }
      for (const f of ['select', 'eq', 'in', 'lte', 'gte', 'or', 'order', 'limit', 'neq', 'is', 'not']) q[f] = () => q
      q.maybeSingle = () => Promise.resolve({ data: (tabelas[tabela] ?? [])[0] ?? null, error: null })
      q.then = (f: (v: typeof r) => unknown) => Promise.resolve(r).then(f)
      return q
    },
  } as unknown as SupabaseClient
}

const compromisso = (id: string, titulo: string) => ({ id, titulo, dia: '2027-01-12', hora_inicio: '09:00:00', hora_fim: null, local: null, repete: 'nao', repete_ate: null, so_adultos: false, para_todos: true, criado_por: 'ana', origem: null, para_quem: null })

const tabelas = {
  quadro_compromissos: [compromisso('c1', 'Reunião da escola geral'), compromisso('c2', 'Dentista dos meninos')],
  quadro_compromisso_filhos: [{ compromisso_id: 'c2', filho_id: 'filho-1' }],
  quadro_convites: [],
  casa_membros: [{ user_id: 'ana' }],
  perfis_pessoa: [],
  quadro_lembretes: [],
}

const e = { casaId: 'casa', userId: 'ana', hoje: '2027-01-10' }

describe('o Muse não enxerga compromissos de filhos', () => {
  it('agenda: o compromisso de filhos fica de fora e o resto continua', async () => {
    const saida = JSON.stringify(await lerAgendaDoMuse(bancoDeServico(tabelas), { ...e, dias: 7, incluirParaOutros: true }))
    expect(saida).toContain('Reunião da escola geral')
    expect(saida).not.toContain('Dentista dos meninos')
  })
  it('atenção: o compromisso de filhos fica de fora e o resto continua', async () => {
    const saida = JSON.stringify(await lerAtencaoDoMuse(bancoDeServico(tabelas), e))
    expect(saida).not.toContain('Dentista dos meninos')
  })
})
