import { describe, expect, it } from 'vitest'
import { montarAnalise, type EntradaDaAnalise } from '@/lib/analises/analise'
import { cardDaAtencaoDoMes } from './atencao-bloco'

const entrada: EntradaDaAnalise = { hoje: '2026-12-13', tetos: [], atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: 200 }
const achado = (o: Partial<{ titulo: string; urgente: boolean }> = {}) => ({ titulo: 'Janeiro fecha negativo', causa: 'c', acao: 'a', tela: 'saude' as const, urgente: false, ...o })

describe('cardDaAtencaoDoMes', () => {
  it('sem nada pedindo atenção e sem leitura: só a linha do Levia, calma', () => {
    const c = cardDaAtencaoDoMes(montarAnalise(entrada), null)
    expect(c.levia).toEqual({ titulo: 'Nada pedindo atenção agora', detalhe: null, urgente: false })
    expect(c.muse).toBeNull()
  })
  it('conta os pontos como a aba Atenção e marca urgente', () => {
    const a = montarAnalise({ ...entrada, sobraDoMes: -50, contas: [{ nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' }] })
    const c = cardDaAtencaoDoMes(a, null)
    expect(c.levia.titulo).toBe(`${a.resumo.pontos + a.solucoes.length} pontos pedem atenção`)
    expect(c.levia.urgente).toBe(true)
    expect(c.levia.detalhe).toBeTruthy()
  })
  it('um ponto só, no singular', () => {
    const a = montarAnalise({ ...entrada, contas: [{ nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' }] })
    expect(cardDaAtencaoDoMes(a, null).levia).toMatchObject({ titulo: '1 ponto pede atenção', urgente: true })
  })
  it('a linha do Muse mostra o achado urgente (senão o primeiro), a contagem e quando foi enviada', () => {
    const a = montarAnalise(entrada)
    const c = cardDaAtencaoDoMes(a, { achados: [achado({ titulo: 'Primeiro' }), achado({ titulo: 'Segundo', urgente: true })], quando: 'enviada hoje às 14h05' })
    expect(c.muse).toEqual({ titulo: 'Segundo', detalhe: '2 pontos · enviada hoje às 14h05', urgente: true })
    const d = cardDaAtencaoDoMes(a, { achados: [achado({ titulo: 'Primeiro' })], quando: 'enviada ontem às 09h00' })
    expect(d.muse).toEqual({ titulo: 'Primeiro', detalhe: '1 ponto · enviada ontem às 09h00', urgente: false })
  })
  it('o Muse não muda a linha do Levia (o que não foi conferido fica separado)', () => {
    const a = montarAnalise(entrada)
    expect(cardDaAtencaoDoMes(a, { achados: [achado({ urgente: true })], quando: 'x' }).levia).toEqual(cardDaAtencaoDoMes(a, null).levia)
  })
})
