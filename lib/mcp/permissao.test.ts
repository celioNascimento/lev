import { describe, expect, it } from 'vitest'
import { EXPLICACAO_DA_PERMISSAO, PERMISSAO_PADRAO, PERMISSOES, ROTULO_DA_PERMISSAO, permissaoDaConexao, podeEscrever } from './permissao'

describe('permissão da conexão do Claude', () => {
  it('só "leitura_e_escrita" dá poder de escrita; o resto vira leitura', () => {
    expect(permissaoDaConexao('leitura_e_escrita')).toBe('leitura_e_escrita')
    for (const v of ['leitura', 'escrita', 'LEITURA_E_ESCRITA', '', null, undefined, 1, true, {}, ['leitura_e_escrita']]) expect(permissaoDaConexao(v)).toBe('leitura')
  })
  it('podeEscrever só com o valor exato', () => {
    expect(podeEscrever('leitura_e_escrita')).toBe(true)
    for (const v of ['leitura', 'agenda', null, undefined, 'leitura_e_escrita ']) expect(podeEscrever(v)).toBe(false)
  })
  it('o padrão é só leitura', () => {
    expect(PERMISSAO_PADRAO).toBe('leitura')
    expect(PERMISSOES).toEqual(['leitura', 'leitura_e_escrita'])
  })
  it('a tela explica cada opção', () => {
    expect(ROTULO_DA_PERMISSAO).toEqual({ leitura: 'Só leitura', leitura_e_escrita: 'Leitura e escrita' })
    for (const p of PERMISSOES) expect(EXPLICACAO_DA_PERMISSAO[p].length).toBeGreaterThan(20)
    expect(EXPLICACAO_DA_PERMISSAO.leitura_e_escrita).toContain('confirmar no Levia')
  })
})
