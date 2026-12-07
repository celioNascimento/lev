import { describe, expect, it } from 'vitest'
import { linhaAtualizarSaldos, podeAtualizarSaldos } from './atualizar-saldos'

describe('podeAtualizarSaldos', () => {
  it('só adulto, e só com a conexão bancária ligada', () => {
    expect(podeAtualizarSaldos('adulto', true)).toBe(true)
    expect(podeAtualizarSaldos('adulto', false)).toBe(false)
    expect(podeAtualizarSaldos('filho', true)).toBe(false)
    expect(podeAtualizarSaldos('quadro', true)).toBe(false)
    expect(podeAtualizarSaldos(null, true)).toBe(false)
  })
})

describe('linhaAtualizarSaldos', () => {
  it('muda o texto em cada fase e nunca é um link', () => {
    expect(linhaAtualizarSaldos('parado').rotulo).toBe('Atualizar saldos')
    expect(linhaAtualizarSaldos('atualizando').rotulo).toBe('Pedindo…')
    expect(linhaAtualizarSaldos('pronto').rotulo).toBe('Pedido enviado')
    for (const f of ['parado', 'atualizando', 'pronto'] as const) {
      expect(linhaAtualizarSaldos(f).href).toBeNull()
      expect(linhaAtualizarSaldos(f).icone).toBe('atualizar')
    }
  })
})
