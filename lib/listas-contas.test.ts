import { describe, expect, it } from 'vitest'
import { ROTAS_CONFIG } from './configuracoes'
import { ACOES_CARTAO, ACOES_CARTAO_DETALHE, ACOES_INVESTIMENTOS, ACOES_MES, ACOES_PAGAR, acoesSaude } from './listas-contas'
import { ICONES_LISTA } from '../components/icones-lista'

const todas = [
  ['Mês', ACOES_MES],
  ['Cartão', ACOES_CARTAO],
  ['tela de um cartão', ACOES_CARTAO_DETALHE],
  ['Saúde', acoesSaude({ conferir: 2 })],
  ['Pagar', ACOES_PAGAR],
  ['Investimentos', ACOES_INVESTIMENTOS],
] as const

describe('ações do ⋮ das telas de Contas', () => {
  it.each(todas)('⋮ da tela %s: caminho interno, ícone conhecido e nenhum caminho repetido', (_tela, acoes) => {
    const itens = acoes.flatMap((s) => s.itens)
    for (const item of itens) {
      expect(item.href?.startsWith('/'), item.rotulo).toBe(true)
      expect(ICONES_LISTA[item.icone], item.rotulo).toBeTruthy()
    }
    expect(new Set(itens.map((i) => i.href)).size).toBe(itens.length)
  })

  it('reusa os caminhos de Configurações (nada de endereço escrito duas vezes)', () => {
    const cartao = ACOES_CARTAO.flatMap((s) => s.itens.map((i) => i.href))
    expect(cartao).toEqual(['/contas/lancamento', ROTAS_CONFIG.cartao, ROTAS_CONFIG.conferirFatura, ROTAS_CONFIG.importar])
  })

  it('tela de um cartão: só as datas e a importação (a conferência da fatura já tem atalho no topo)', () => {
    const hrefs = ACOES_CARTAO_DETALHE.flatMap((s) => s.itens.map((i) => i.href))
    expect(hrefs).toEqual(['/contas/lancamento', ROTAS_CONFIG.cartao, ROTAS_CONFIG.importar])
  })

  it('Investimentos: leva a adicionar banco e aos nomes dos bancos', () => {
    const hrefs = ACOES_INVESTIMENTOS.flatMap((s) => s.itens.map((i) => i.href))
    expect(hrefs).toEqual(['/contas/lancamento', ROTAS_CONFIG.adicionarBanco, ROTAS_CONFIG.nomesDosBancos])
  })

  it('Saúde: o contador da Conferência só aparece quando há pontos', () => {
    const com = acoesSaude({ conferir: 4 }).flatMap((s) => s.itens).find((i) => i.rotulo === 'Conferir lançamentos')
    expect(com).toMatchObject({ valor: '4', ponto: true, tom: 'atencao' })
    const sem = acoesSaude({ conferir: 0 }).flatMap((s) => s.itens).find((i) => i.rotulo === 'Conferir lançamentos')
    expect(sem?.valor).toBeUndefined()
    expect(sem?.ponto).toBeUndefined()
  })

  it('Pagar: o ⋮ leva aos avisos no celular, que ficam em Configurações', () => {
    const hrefs = ACOES_PAGAR.flatMap((s) => s.itens.map((i) => i.href))
    expect(hrefs).toEqual(['/contas/lancamento', ROTAS_CONFIG.avisos])
  })
})
