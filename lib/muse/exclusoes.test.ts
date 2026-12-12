import { describe, expect, it } from 'vitest'
import type { FonteAtencao, ItemAtencao } from '@/lib/home/atencao'
import { FICHAS } from '@/lib/home/fichas'
import { FICHAS_DO_MUSE, FONTES_DO_MUSE, aniversarioLiberado, doAdulto, ehMenor, fichaLiberada, filtrarAtencao, filtrarFichas, fonteLiberada, lancamentoLiberado, semPresenteOculto } from './exclusoes'

const item = (id: string, fonte: FonteAtencao): ItemAtencao => ({ id, fonte, titulo: 't', detalhe: 'd', dia: '2026-12-12', hora: null, dependeDela: false, agora: false, href: '/x', icone: 'quadro' })
const ADULTOS = new Set(['pai', 'mae'])

describe('menores', () => {
  it('só o papel adulto é adulto; filho, tablet e desconhecido são menores', () => {
    expect(ehMenor('adulto')).toBe(false)
    for (const p of ['filho', 'quadro', null, undefined] as const) expect(ehMenor(p)).toBe(true)
  })
  it('doAdulto exige id conhecido entre os adultos', () => {
    expect(doAdulto('pai', ADULTOS)).toBe(true)
    expect(doAdulto('filho1', ADULTOS)).toBe(false)
    expect(doAdulto(null, ADULTOS)).toBe(false)
    expect(doAdulto('', ADULTOS)).toBe(false)
  })
})

describe('fontes e fichas liberadas', () => {
  it('liberam contas, fatura, agenda, lembrete, tarefa e aniversário', () => {
    expect([...FONTES_DO_MUSE].sort()).toEqual(['agenda', 'aniversario', 'conta', 'fatura', 'lembrete', 'tarefa'])
  })
  it('pedidos de filhos e veículos ficam de fora', () => {
    expect(fonteLiberada('pedido')).toBe(false)
    expect(fonteLiberada('veiculo')).toBe(false)
    expect(fonteLiberada('qualquer-coisa-nova')).toBe(false)
  })
  it('fichas: saldo, fatura e falta pagar; investimentos e projetos fora', () => {
    expect([...FICHAS_DO_MUSE].sort()).toEqual(['falta-pagar', 'fatura', 'saldo'])
    expect(fichaLiberada('investimentos')).toBe(false)
    expect(fichaLiberada('falta-projetos')).toBe(false)
  })
  it('toda ficha da home que não está liberada é recusada (uma ficha nova nasce bloqueada)', () => {
    for (const f of FICHAS) expect(fichaLiberada(f)).toBe((FICHAS_DO_MUSE as readonly string[]).includes(f))
  })
  it('filtrarFichas mantém a ordem e tira o resto', () => {
    expect(filtrarFichas([{ id: 'investimentos' }, { id: 'saldo' }, { id: 'falta-projetos' }, { id: 'fatura' }])).toEqual([{ id: 'saldo' }, { id: 'fatura' }])
  })
})

describe('presente oculto', () => {
  it('lançamento escondido de quem lê ou escondido por quem lê não sai', () => {
    expect(lancamentoLiberado({})).toBe(true)
    expect(lancamentoLiberado({ reservada: false, ocultaAte: null })).toBe(true)
    expect(lancamentoLiberado({ reservada: true })).toBe(false)
    expect(lancamentoLiberado({ ocultaAte: '2026-12-25' })).toBe(false)
  })
})

describe('semPresenteOculto', () => {
  it('tira os dois lados do presente oculto e mantém o resto na ordem', () => {
    const l = [{ id: 1 }, { id: 2, reservada: true }, { id: 3, ocultaAte: '2026-12-25' }, { id: 4, reservada: false, ocultaAte: undefined }, { id: 5 }]
    expect(semPresenteOculto(l).map((x) => x.id)).toEqual([1, 4, 5])
  })
})

describe('aniversários', () => {
  it('só de adulto e o de casamento', () => {
    expect(aniversarioLiberado('aniversario:pai:2026-12-20', ADULTOS)).toBe(true)
    expect(aniversarioLiberado('aniversario:casamento:2027-03-10', ADULTOS)).toBe(true)
    expect(aniversarioLiberado('aniversario:filho1:2026-12-20', ADULTOS)).toBe(false)
  })
  it('id fora do formato sai', () => {
    for (const ruim of ['', 'aniversario', 'aniversario:', 'agenda:pai:2026-12-20', 'pai']) expect(aniversarioLiberado(ruim, ADULTOS)).toBe(false)
  })
})

describe('filtrarAtencao', () => {
  it('tira pedidos, veículos e aniversário de menor, e mantém o resto na ordem', () => {
    const entrada = [
      item('conta:1:2026-12', 'conta'),
      item('pedido:1', 'pedido'),
      item('veiculo:1', 'veiculo'),
      item('aniversario:filho1:2026-12-20', 'aniversario'),
      item('aniversario:mae:2026-12-21', 'aniversario'),
      item('agenda:9:2026-12-13', 'agenda'),
    ]
    expect(filtrarAtencao(entrada, ADULTOS).map((i) => i.id)).toEqual(['conta:1:2026-12', 'aniversario:mae:2026-12-21', 'agenda:9:2026-12-13'])
  })
  it('sem adultos conhecidos, nenhum aniversário sai (só o de casamento)', () => {
    const r = filtrarAtencao([item('aniversario:pai:2026-12-20', 'aniversario'), item('aniversario:casamento:2027-03-10', 'aniversario')], new Set())
    expect(r.map((i) => i.id)).toEqual(['aniversario:casamento:2027-03-10'])
  })
})
