import { describe, expect, it } from 'vitest'
import { ROTAS_CONFIG } from './configuracoes'
import { ACOES_CARTAO, ACOES_MES, LISTA_CARTAO_DETALHE, LISTA_INVESTIMENTOS, listaSaude } from './listas-contas'
import type { SecaoLista } from './lista-padrao'
import { ICONES_LISTA } from '../components/icones-lista'

const todas: Record<string, SecaoLista[]> = { 'cartão (tela de um cartão)': LISTA_CARTAO_DETALHE, investimentos: LISTA_INVESTIMENTOS, saude: listaSaude({ conferir: 2 }) }

describe('listas de Contas', () => {
  it('toda linha tem descrição, caminho interno e ícone conhecido', () => {
    for (const [tela, secoes] of Object.entries(todas)) {
      for (const item of secoes.flatMap((s) => s.itens)) {
        expect(item.descricao, `${tela}: ${item.rotulo}`).toBeTruthy()
        expect(item.href?.startsWith('/'), `${tela}: ${item.rotulo}`).toBe(true)
        expect(ICONES_LISTA[item.icone], `${tela}: ${item.rotulo}`).toBeTruthy()
      }
    }
  })

  it.each([['Mês', ACOES_MES], ['Cartão', ACOES_CARTAO]])('⋮ da aba %s: caminho interno, ícone conhecido e nenhum caminho repetido', (_aba, acoes) => {
    const itens = acoes.flatMap((s) => s.itens)
    for (const item of itens) {
      expect(item.href?.startsWith('/'), item.rotulo).toBe(true)
      expect(ICONES_LISTA[item.icone], item.rotulo).toBeTruthy()
    }
    expect(new Set(itens.map((i) => i.href)).size).toBe(itens.length)
  })

  it('dentro de uma tela não há dois caminhos iguais', () => {
    for (const [tela, secoes] of Object.entries(todas)) {
      const hrefs = secoes.flatMap((s) => s.itens.map((i) => i.href))
      expect(new Set(hrefs).size, tela).toBe(hrefs.length)
    }
  })

  it('reusa os caminhos de Configurações (nada de endereço escrito duas vezes)', () => {
    const cartao = ACOES_CARTAO.flatMap((s) => s.itens.map((i) => i.href))
    expect(cartao).toEqual(['/contas/lancamento', ROTAS_CONFIG.cartao, ROTAS_CONFIG.conferirFatura, ROTAS_CONFIG.importar])
  })

  it('Saúde: o contador da Conferência só aparece quando há pontos', () => {
    const com = listaSaude({ conferir: 4 })[0].itens.find((i) => i.rotulo === 'Conferir lançamentos')
    expect(com).toMatchObject({ valor: '4', ponto: true, tom: 'atencao' })
    const sem = listaSaude({ conferir: 0 })[0].itens.find((i) => i.rotulo === 'Conferir lançamentos')
    expect(sem?.valor).toBeUndefined()
    expect(sem?.ponto).toBeUndefined()
  })
})
