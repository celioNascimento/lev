import { describe, expect, it } from 'vitest'
import { itensDaCasaPorPessoa, temItensDaCasa, type LembreteAberto, type MembroDaCasa, type TarefaAberta } from './avisos-casa'

const HOJE = '2026-12-14'
const MEMBROS: MembroDaCasa[] = [
  { casaId: 'c1', userId: 'ana', papel: 'adulto' },
  { casaId: 'c1', userId: 'leo', papel: 'filho' },
  { casaId: 'c1', userId: 'tab', papel: 'quadro' },
]
const tarefa = (o: Partial<TarefaAberta['tarefa']> = {}, casaId = 'c1'): TarefaAberta => ({ casaId, tarefa: { responsavelId: 'leo', titulo: 'Dever', prazo: HOJE, feitaEm: null, conferidaEm: null, ...o } })
const lembrete = (o: Partial<LembreteAberto['lembrete']> = {}, casaId = 'c1'): LembreteAberto => ({ casaId, lembrete: { responsavelId: 'ana', titulo: 'Uniforme', dia: HOJE, hora: '07:30', feitoEm: null, ...o } })

describe('itensDaCasaPorPessoa', () => {
  it('tarefa com prazo hoje e lembrete do dia entram para o responsável', () => {
    const r = itensDaCasaPorPessoa([tarefa()], [lembrete()], MEMBROS, HOJE)
    expect(r.get('leo')).toEqual({ tarefas: [{ titulo: 'Dever', hora: null }], lembretes: [], atrasados: 0 })
    expect(r.get('ana')).toEqual({ tarefas: [], lembretes: [{ titulo: 'Uniforme', hora: '07:30' }], atrasados: 0 })
  })
  it('atrasados só contam (sem os títulos)', () => {
    const r = itensDaCasaPorPessoa([tarefa({ prazo: '2026-12-10' }), tarefa({ prazo: '2026-12-12', titulo: 'Outra' })], [lembrete({ dia: '2026-12-13', responsavelId: 'leo' })], MEMBROS, HOJE)
    expect(r.get('leo')).toEqual({ tarefas: [], lembretes: [], atrasados: 3 })
  })
  it('o que é de outro dia, já feito ou já conferido não entra', () => {
    const r = itensDaCasaPorPessoa([tarefa({ prazo: '2026-12-20' }), tarefa({ feitaEm: 'x' }), tarefa({ conferidaEm: 'x' })], [lembrete({ dia: '2026-12-20' }), lembrete({ feitoEm: 'x' })], MEMBROS, HOJE)
    expect(r.size).toBe(0)
  })
  it('só recebe quem ainda é adulto ou filho da mesma casa; o tablet e quem saiu não', () => {
    const r = itensDaCasaPorPessoa([tarefa({ responsavelId: 'tab' }), tarefa({ responsavelId: 'saiu' }), tarefa({ responsavelId: 'leo' }, 'outra-casa')], [], MEMBROS, HOJE)
    expect(r.size).toBe(0)
  })
  it('temItensDaCasa diz se há algo para avisar', () => {
    expect(temItensDaCasa(null)).toBe(false)
    expect(temItensDaCasa({ tarefas: [], lembretes: [], atrasados: 0 })).toBe(false)
    expect(temItensDaCasa({ tarefas: [], lembretes: [], atrasados: 1 })).toBe(true)
  })
})
