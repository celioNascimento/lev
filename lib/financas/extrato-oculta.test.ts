import { describe, expect, it } from 'vitest'
import { montarPainelCartao } from './cartao'
import { montarExtrato } from './extrato'
import { seloOculta } from './ocultar'
import { textoNeutro } from './reservada'
import { sugestoesDoPeriodo } from './tags'
import type { TransacaoBruta } from './tipos'

const base: TransacaoBruta = { id: 't1', descricao: 'Joalheria Aurora', valor: -300, tipo: 'DEBIT', data: '2026-12-10T15:00:00Z', categoria: 'Shopping', contaTipo: 'BANK', contaId: 'c1' }
const reservada: TransacaoBruta = { ...base, id: 'r1', descricao: textoNeutro('r1'), categoria: null, reservada: true }
const dela: TransacaoBruta = { ...base, id: 'o1', ocultaAte: '2026-12-25' }

describe('Extrato: linha reservada e selo', () => {
  const linhas = (t: TransacaoBruta[]) => montarExtrato(t, '2026-12', null).dias.flatMap((d) => d.linhas)

  it('a reservada não abre nenhuma ação (categoria, marcar, projeto, divisão, renda) nem mostra aviso', () => {
    const [l] = linhas([reservada])
    expect(l).toMatchObject({ reservada: true, editavel: false, marcavel: false, projetavel: false, dividivel: false, editavelRenda: false, aviso: null, descricao: textoNeutro('r1'), fluxo: -300 })
  })
  it('a reservada de entrada também não abre categoria de renda', () => {
    const entrada: TransacaoBruta = { ...reservada, id: 'r2', valor: 500, tipo: 'CREDIT' }
    expect(linhas([entrada])[0]).toMatchObject({ reservada: true, editavelRenda: false, dividivel: false })
  })
  it('quem escondeu vê o selo e continua com a linha normal', () => {
    const [l] = linhas([dela])
    expect(l).toMatchObject({ reservada: false, ocultaAte: '2026-12-25', editavel: true, descricao: 'Joalheria Aurora' })
  })
  it('compra sem ocultação não tem selo', () => {
    expect(linhas([base])[0]).toMatchObject({ reservada: false, ocultaAte: null })
  })
  it('o texto do selo não traz nomes', () => {
    expect(seloOculta('2026-12-25')).toBe('Oculta até 25/12')
  })
})

describe('Cartão e tags', () => {
  const cartao = (t: TransacaoBruta): TransacaoBruta => ({ ...t, contaTipo: 'CREDIT', valor: 300, tipo: 'CREDIT' })
  it('o cartão leva reservada e selo até a linha', () => {
    const p = montarPainelCartao([cartao(reservada), cartao(dela)], '2026-12', null)
    const compras = p.porDia.flatMap((d) => d.compras)
    expect(compras.find((c) => c.id === 'r1')).toMatchObject({ reservada: true })
    expect(compras.find((c) => c.id === 'o1')).toMatchObject({ reservada: false, ocultaAte: '2026-12-25' })
  })
  it('compra oculta e reservada não são sugeridas para tag', () => {
    const tag = { id: 'g1', nome: 'Viagem', foraDaMedia: false, inicio: '2026-12-01', fim: '2026-12-31' }
    const s = sugestoesDoPeriodo([base, reservada, dela], tag)
    expect(s.map((c) => c.id)).toEqual(['t1'])
  })
})
