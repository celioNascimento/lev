import { describe, expect, it } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { LIMITE_URGENTES, montarPayloadDoWidget, textoSemValores, VERSAO_DO_WIDGET } from './payload'

const HOJE = '2026-12-06'
const item = (p: Partial<ItemAtencao> & Pick<ItemAtencao, 'id'>): ItemAtencao => ({
  fonte: 'conta',
  titulo: 'Conta de luz',
  detalhe: 'Vence hoje · R$ 120,00',
  dia: HOJE,
  hora: null,
  dependeDela: true,
  agora: false,
  href: '/contas/pagar',
  icone: 'contas',
  ...p,
})
const base = { hoje: HOJE, fora: [], espaco: 'familia' as const, esconderValores: false, geradoEm: '2026-12-06T18:00:00.000Z' }

describe('textoSemValores', () => {
  it('troca valores em reais, com ou sem milhar e centavos', () => {
    expect(textoSemValores('Vence hoje · R$ 120,00')).toBe('Vence hoje · R$ ••••')
    expect(textoSemValores('Fatura de R$ 1.250,00 e R$ 3,5')).toBe('Fatura de R$ •••• e R$ ••••')
    expect(textoSemValores('Total R$12')).toBe('Total R$ ••••')
  })
  it('cobre o espaço sem quebra que o formatador usa e valores negativos', () => {
    expect(textoSemValores('Falta R$\u00a01.250,00')).toBe('Falta R$ ••••')
    expect(textoSemValores('Saldo -R$ 50,00')).toBe('Saldo -R$ ••••')
  })
  it('não mexe no que não é dinheiro', () => {
    expect(textoSemValores('Dentista · 09:00')).toBe('Dentista · 09:00')
  })
})

describe('montarPayloadDoWidget', () => {
  it('sem itens: faixa nula, listas vazias e a versão do formato', () => {
    const p = montarPayloadDoWidget({ ...base, itens: [] })
    expect(p).toEqual({ versao: VERSAO_DO_WIDGET, geradoEm: base.geradoEm, hoje: HOJE, espaco: 'familia', valoresEscondidos: false, faixa: null, fichas: [], cartoes: [], urgentes: [], proximos: [], escondidos: 0, disponiveis: [] })
  })

  it('leva junto a lista de blocos que a pessoa pode escolher', () => {
    const disponiveis = [{ id: 'saldo', rotulo: 'Saldo das contas', padrao: true }]
    expect(montarPayloadDoWidget({ ...base, itens: [], disponiveis }).disponiveis).toEqual(disponiveis)
  })

  it('separa urgentes de próximos e descreve a faixa', () => {
    const p = montarPayloadDoWidget({
      ...base,
      itens: [item({ id: 'a', dia: '2026-12-04' }), item({ id: 'b' }), item({ id: 'c', dia: '2026-12-08', fonte: 'agenda', titulo: 'Dentista', detalhe: 'Compromisso', href: '/quadro', hora: '09:00' })],
    })
    expect(p.urgentes.map((i) => i.id)).toEqual(['a', 'b'])
    expect(p.proximos.map((i) => i.id)).toEqual(['c'])
    expect(p.faixa).toEqual({ titulo: '2 coisas pedem atenção', detalhe: '1 atrasada · 1 para hoje' })
  })

  it('manda o rótulo do dia e o tom de cada item', () => {
    const p = montarPayloadDoWidget({ ...base, itens: [item({ id: 'a', dia: '2026-12-04' }), item({ id: 'b' }), item({ id: 'c', dia: '2026-12-07', hora: '09:00' })] })
    expect(p.urgentes[0]).toMatchObject({ quando: 'Atrasado 2 dias', tom: 'ruim' })
    expect(p.urgentes[1]).toMatchObject({ quando: 'Hoje', tom: 'atencao' })
    expect(p.proximos[0]).toMatchObject({ quando: 'Amanhã 09:00', tom: null })
  })

  it('fonte tirada da faixa cai nos próximos, mesmo atrasada', () => {
    const p = montarPayloadDoWidget({ ...base, fora: ['conta'], itens: [item({ id: 'a', dia: '2026-12-04' })] })
    expect(p.urgentes).toEqual([])
    expect(p.proximos.map((i) => i.id)).toEqual(['a'])
    expect(p.faixa).toBeNull()
  })

  it('esconde valores no título e no detalhe, e avisa no payload', () => {
    const p = montarPayloadDoWidget({ ...base, esconderValores: true, itens: [item({ id: 'a', titulo: 'Fatura R$ 1.250,00' })] })
    expect(p.valoresEscondidos).toBe(true)
    expect(p.urgentes[0].titulo).toBe('Fatura R$ ••••')
    expect(p.urgentes[0].detalhe).toBe('Vence hoje · R$ ••••')
    expect(JSON.stringify(p)).not.toMatch(/\d,\d{2}/)
  })

  it('corta no limite e conta o que ficou de fora', () => {
    const muitos = Array.from({ length: LIMITE_URGENTES + 3 }, (_, n) => item({ id: `x${String(n).padStart(2, '0')}` }))
    const p = montarPayloadDoWidget({ ...base, itens: muitos })
    expect(p.urgentes).toHaveLength(LIMITE_URGENTES)
    expect(p.escondidos).toBe(3)
    expect(p.faixa?.titulo).toBe(`${LIMITE_URGENTES + 3} coisas pedem atenção`)
  })

  it('leva as fichas do resumo, na ordem recebida', () => {
    const fichas = [{ id: 'saldo' as const, rotulo: 'Contas', valor: 'R$ 10,00', tom: null, href: '/contas' }]
    expect(montarPayloadDoWidget({ ...base, itens: [], fichas }).fichas).toEqual(fichas)
  })

  it('leva os cartões na ordem recebida', () => {
    const cartoes = [{ id: 'cofre' as const, titulo: 'Cofre de senhas', linhas: [] }]
    expect(montarPayloadDoWidget({ ...base, itens: [], cartoes }).cartoes).toEqual(cartoes)
  })

  it('com "Próximos dias" desligado, a lista vai vazia, mas a faixa de urgência continua', () => {
    const itens = [item({ id: 'a' }), item({ id: 'c', dia: '2026-12-08', fonte: 'agenda', titulo: 'Dentista', detalhe: 'Compromisso', href: '/quadro' })]
    const p = montarPayloadDoWidget({ ...base, itens, proximosDias: false })
    expect(p.proximos).toEqual([])
    expect(p.urgentes.map((i) => i.id)).toEqual(['a'])
    expect(p.faixa?.titulo).toBe('1 coisa pede atenção')
  })

  it('não vaza campos internos do item', () => {
    const p = montarPayloadDoWidget({ ...base, itens: [item({ id: 'a' })] })
    expect(Object.keys(p.urgentes[0]).sort()).toEqual(['dependeDela', 'detalhe', 'fonte', 'href', 'id', 'quando', 'titulo', 'tom'])
  })
})

describe('montarPayloadDoWidget: aviso sem dia', () => {
  it('não vai ao widget (fica só na tela inicial)', () => {
    const aviso = item({ id: 'conciliacao:pares', fonte: 'conciliacao', semDia: true, dia: '2026-12-07', agora: false })
    const p = montarPayloadDoWidget({ ...base, itens: [aviso] })
    expect(p.urgentes).toEqual([])
    expect(p.proximos).toEqual([])
    expect(p.escondidos).toBe(0)
  })
})
