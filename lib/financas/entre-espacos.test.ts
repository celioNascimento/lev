import { describe, expect, it } from 'vitest'
import { JANELA_DIAS, parearEntreEspacos, type LinhaParaPar } from './entre-espacos'

let n = 0
function linha(p: Partial<LinhaParaPar> & Pick<LinhaParaPar, 'casaId' | 'valor'>): LinhaParaPar {
  n += 1
  return { id: `t${n}`, data: '2026-12-10T15:00:00-03:00', descricao: 'Transferência enviada pelo Pix|Célio N', contaTipo: 'BANK', manual: false, interna: false, ...p }
}

describe('parearEntreEspacos', () => {
  it('pareia a saída de um espaço com a entrada do mesmo valor no outro', () => {
    const saida = linha({ casaId: 'pessoal', valor: -500 })
    const entrada = linha({ casaId: 'familia', valor: 500, descricao: 'Transferência recebida pelo Pix|Célio N' })
    expect([...parearEntreEspacos([entrada, saida])].sort()).toEqual([entrada.id, saida.id].sort())
  })

  it('não pareia dentro do mesmo espaço, nem com um espaço só nos dados', () => {
    const a = linha({ casaId: 'familia', valor: -500 })
    const b = linha({ casaId: 'familia', valor: 500 })
    expect(parearEntreEspacos([a, b]).size).toBe(0)
    const c = linha({ casaId: 'pessoal', valor: 777 })
    expect(parearEntreEspacos([a, b, c]).size).toBe(0)
  })

  it('valor diferente, mesmo por centavos, não pareia; arredondamento de ponto flutuante não atrapalha', () => {
    expect(parearEntreEspacos([linha({ casaId: 'pessoal', valor: -100.1 }), linha({ casaId: 'familia', valor: 100.11 })]).size).toBe(0)
    expect(parearEntreEspacos([linha({ casaId: 'pessoal', valor: -0.1 - 0.2 }), linha({ casaId: 'familia', valor: 0.3 })]).size).toBe(2)
  })

  it('respeita a janela de dias', () => {
    const saida = linha({ casaId: 'pessoal', valor: -300, data: '2026-12-10T10:00:00-03:00' })
    const dentro = linha({ casaId: 'familia', valor: 300, data: `2026-12-${10 + JANELA_DIAS}T10:00:00-03:00` })
    const fora = linha({ casaId: 'familia', valor: 300, data: `2026-12-${11 + JANELA_DIAS}T10:00:00-03:00` })
    expect(parearEntreEspacos([saida, dentro]).size).toBe(2)
    expect(parearEntreEspacos([saida, fora]).size).toBe(0)
  })

  it('só transferências: compra no débito com o mesmo valor não é par', () => {
    const compra = linha({ casaId: 'pessoal', valor: -80, descricao: 'Compra no débito|Mercado' })
    const entrada = linha({ casaId: 'familia', valor: 80 })
    expect(parearEntreEspacos([compra, entrada]).size).toBe(0)
  })

  it('ignora cartão, lançamento manual e o que já é "entre contas suas"', () => {
    const entrada = linha({ casaId: 'familia', valor: 200 })
    expect(parearEntreEspacos([linha({ casaId: 'pessoal', valor: -200, contaTipo: 'CREDIT' }), entrada]).size).toBe(0)
    expect(parearEntreEspacos([linha({ casaId: 'pessoal', valor: -200, manual: true }), entrada]).size).toBe(0)
    expect(parearEntreEspacos([linha({ casaId: 'pessoal', valor: -200, interna: true }), entrada]).size).toBe(0)
  })

  it('cada movimentação entra num par só, e vale o par mais próximo no tempo', () => {
    const saida1 = linha({ casaId: 'pessoal', valor: -100, data: '2026-12-10T10:00:00-03:00' })
    const saida2 = linha({ casaId: 'pessoal', valor: -100, data: '2026-12-11T10:00:00-03:00' })
    const entrada = linha({ casaId: 'familia', valor: 100, data: '2026-12-11T12:00:00-03:00' })
    const pares = parearEntreEspacos([saida1, saida2, entrada])
    expect(pares.size).toBe(2)
    expect(pares.has(entrada.id)).toBe(true)
    // A entrada de 11/12 fica com a saída de 10/12 (a mais antiga é tratada primeiro e está a 1 dia); a outra segue sozinha.
    expect(pares.has(saida1.id)).toBe(true)
    expect(pares.has(saida2.id)).toBe(false)
  })

  it('o resultado não depende da ordem em que as linhas chegam', () => {
    const a = linha({ casaId: 'pessoal', valor: -100, data: '2026-12-10T10:00:00-03:00' })
    const b = linha({ casaId: 'pessoal', valor: -100, data: '2026-12-11T10:00:00-03:00' })
    const c = linha({ casaId: 'familia', valor: 100, data: '2026-12-11T12:00:00-03:00' })
    expect([...parearEntreEspacos([a, b, c])].sort()).toEqual([...parearEntreEspacos([c, b, a])].sort())
  })

  it('o dia vale no fuso da casa (23h30 e 00h30 de dias seguidos contam 1 dia, não 0)', () => {
    const saida = linha({ casaId: 'pessoal', valor: -50, data: '2026-12-10T23:30:00-03:00' })
    const entrada = linha({ casaId: 'familia', valor: 50, data: '2026-12-11T00:30:00-03:00' })
    expect(parearEntreEspacos([saida, entrada]).size).toBe(2)
  })
})
