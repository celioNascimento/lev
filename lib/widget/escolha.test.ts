import { describe, expect, it } from 'vitest'
import { blocosDisponiveis, escolherBlocos } from './escolha'

describe('escolherBlocos', () => {
  it('sem pedido, vale o padrão do catálogo para adulto: fichas, projetos ativos e próximos dias', () => {
    expect(escolherBlocos(null, 'adulto')).toEqual({
      fichas: ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'],
      cartoes: ['projetos-ativos'],
      proximosDias: true,
    })
  })

  it('filho só tem o que o catálogo libera para ele (sem finanças)', () => {
    expect(escolherBlocos(null, 'filho')).toEqual({ fichas: [], cartoes: [], proximosDias: true })
    expect(escolherBlocos(['saldo', 'veiculos', 'cofre', 'lista-de-compras'], 'filho')).toEqual({ fichas: [], cartoes: ['lista-de-compras'], proximosDias: false })
  })

  it('tablet também não vê finanças nem veículos', () => {
    const e = escolherBlocos(['saldo', 'veiculos', 'proximo-compromisso'], 'quadro')
    expect(e.fichas).toEqual([])
    expect(e.cartoes).toEqual(['proximo-compromisso'])
  })

  it('respeita a ordem pedida e separa fichas de cartões', () => {
    expect(escolherBlocos(['veiculos', 'fatura', 'saldo', 'cofre'], 'adulto')).toEqual({ fichas: ['fatura', 'saldo'], cartoes: ['veiculos', 'cofre'], proximosDias: false })
  })

  it('"proximos-dias" ligado só quando pedido', () => {
    expect(escolherBlocos(['saldo', 'proximos-dias'], 'adulto').proximosDias).toBe(true)
    expect(escolherBlocos(['saldo'], 'adulto').proximosDias).toBe(false)
  })

  it('ignora repetidos e o que não existe', () => {
    expect(escolherBlocos(['saldo', 'saldo', 'xyz', '__proto__'], 'adulto')).toEqual({ fichas: ['saldo'], cartoes: [], proximosDias: false })
  })

  it('pedido sem nada válido volta ao padrão', () => {
    expect(escolherBlocos(['xyz'], 'adulto')).toEqual(escolherBlocos(null, 'adulto'))
    expect(escolherBlocos([], 'adulto')).toEqual(escolherBlocos(null, 'adulto'))
  })
})

describe('Como está o mês (o mesmo bloco da tela inicial)', () => {
  it('vem desligado no padrão do adulto e entra quando pedido, na ordem pedida', () => {
    expect(escolherBlocos(null, 'adulto').cartoes).not.toContain('como-esta-o-mes')
    expect(escolherBlocos(['como-esta-o-mes', 'saldo', 'cofre'], 'adulto')).toEqual({ fichas: ['saldo'], cartoes: ['como-esta-o-mes', 'cofre'], proximosDias: false })
  })
  it('filho e tablet nunca recebem, mesmo pedindo', () => {
    for (const papel of ['filho', 'quadro'] as const) {
      expect(escolherBlocos(['como-esta-o-mes'], papel)).toEqual(escolherBlocos(null, papel))
      expect(blocosDisponiveis(papel).map((b) => b.id)).not.toContain('como-esta-o-mes')
    }
  })
})

describe('blocos só da tela inicial', () => {
  it('Atenção do mês não é oferecido nem aceito pelo widget', () => {
    expect(blocosDisponiveis('adulto').map((b) => b.id)).not.toContain('atencao-do-mes')
    expect(escolherBlocos(['atencao-do-mes', 'cofre'], 'adulto')).toEqual({ fichas: [], cartoes: ['cofre'], proximosDias: false })
  })
})

describe('blocosDisponiveis', () => {
  it('adulto vê todos os blocos do catálogo, na ordem, com o que vem ligado no padrão', () => {
    const d = blocosDisponiveis('adulto')
    expect(d.map((b) => b.id)).toEqual(['como-esta-o-mes', 'proximos-dias', 'saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos', 'projetos-ativos', 'lista-de-compras', 'veiculos', 'cofre', 'proximo-compromisso'])
    expect(d.find((b) => b.id === 'saldo')).toEqual({ id: 'saldo', rotulo: 'Saldo das contas', padrao: true })
    expect(d.find((b) => b.id === 'cofre')?.padrao).toBe(false)
  })
  it('filho e tablet só veem o que o papel permite (nada de finanças, veículos ou cofre)', () => {
    expect(blocosDisponiveis('filho').map((b) => b.id)).toEqual(['proximos-dias', 'lista-de-compras', 'proximo-compromisso'])
    expect(blocosDisponiveis('quadro').map((b) => b.id)).toEqual(['proximos-dias', 'lista-de-compras', 'proximo-compromisso'])
  })
  it('tudo o que é oferecido é aceito por escolherBlocos (e nada além disso)', () => {
    for (const papel of ['adulto', 'filho', 'quadro'] as const) {
      const ids = blocosDisponiveis(papel).map((b) => b.id)
      const e = escolherBlocos(ids, papel)
      expect([...e.fichas, ...e.cartoes, ...(e.proximosDias ? ['proximos-dias'] : [])].sort()).toEqual([...ids].sort())
    }
  })
})
