import { describe, expect, it } from 'vitest'
import { ORIGEM_DO_CLAUDE, SELO_DO_CLAUDE, podeExcluirPeloClaude } from './origem'

describe('origem do Claude', () => {
  it('só o que entrou por pedido do Claude pode ser excluído por ele', () => {
    expect(ORIGEM_DO_CLAUDE).toBe('claude')
    expect(SELO_DO_CLAUDE).toBe('via Claude')
    expect(podeExcluirPeloClaude({ origem: 'claude' })).toBe(true)
    for (const origem of ['muse', null, undefined, '', 'Claude']) expect(podeExcluirPeloClaude({ origem })).toBe(false)
  })
})
