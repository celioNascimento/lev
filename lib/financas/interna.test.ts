import { describe, expect, it } from 'vitest'
import { internaDe, nomeDaPessoa, trechoDaPessoa } from './interna'

describe('nome e trecho da pessoa', () => {
  it('pega o nome depois do |', () => {
    expect(nomeDaPessoa('Transferência enviada pelo Pix|Giselle G')).toBe('Giselle G')
    expect(trechoDaPessoa('Transferência enviada pelo Pix|Giselle G')).toBe('giselle g')
    expect(trechoDaPessoa('Transferência Recebida|JOSÉ  DA SILVA')).toBe('jose da silva')
  })
  it('sem nome identificável devolve vazio', () => {
    expect(nomeDaPessoa('Pagamento de fatura')).toBeNull()
    expect(trechoDaPessoa('Compra|ab')).toBeNull()
    expect(trechoDaPessoa('Pix|' + 'x'.repeat(41))).toBeNull()
  })
})

describe('internaDe', () => {
  const t = { id: 't1', descricao: 'Transferência enviada pelo Pix|Giselle G', contaTipo: 'BANK' as const }
  it('marca individual vence', () => {
    expect(internaDe({ ...t, descricao: 'Saque' }, new Set(['t1']), [])).toBe('marca')
  })
  it('pessoa da casa reconhece pelo nome, sem diferenciar acento ou maiúscula', () => {
    expect(internaDe(t, new Set(), ['giselle g'])).toBe('pessoa')
    expect(internaDe({ ...t, descricao: 'Transferência Recebida|GISELLE GOMES' }, new Set(), ['giselle g'])).toBe('pessoa')
  })
  it('outras pessoas, cartão e lançamento manual não são afetados pela pessoa', () => {
    expect(internaDe({ ...t, descricao: 'Pix|Aparecida' }, new Set(), ['giselle g'])).toBeNull()
    expect(internaDe({ ...t, contaTipo: 'CREDIT' }, new Set(), ['giselle g'])).toBeNull()
    expect(internaDe({ ...t, manual: true }, new Set(), ['giselle g'])).toBeNull()
  })
})
