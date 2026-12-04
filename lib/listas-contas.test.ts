import { describe, expect, it } from 'vitest'
import { ROTAS_CONFIG } from './configuracoes'
import { LISTA_CARTAO, LISTA_INVESTIMENTOS, LISTA_MES, listaSaude } from './listas-contas'
import type { SecaoLista } from './lista-padrao'
import { ICONES_LISTA } from '../components/icones-lista'

const todas: Record<string, SecaoLista[]> = { mes: LISTA_MES, cartao: LISTA_CARTAO, investimentos: LISTA_INVESTIMENTOS, saude: listaSaude({ conferir: 2 }) }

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

  it('dentro de uma tela não há dois caminhos iguais', () => {
    for (const [tela, secoes] of Object.entries(todas)) {
      const hrefs = secoes.flatMap((s) => s.itens.map((i) => i.href))
      expect(new Set(hrefs).size, tela).toBe(hrefs.length)
    }
  })

  it('reusa os caminhos de Configurações (nada de endereço escrito duas vezes)', () => {
    const cartao = LISTA_CARTAO.flatMap((s) => s.itens.map((i) => i.href))
    expect(cartao).toEqual([ROTAS_CONFIG.cartao, ROTAS_CONFIG.conferirFatura, ROTAS_CONFIG.importar])
  })

  it('Saúde: o contador da Conferência só aparece quando há pontos', () => {
    const com = listaSaude({ conferir: 4 })[0].itens.find((i) => i.rotulo === 'Conferir lançamentos')
    expect(com).toMatchObject({ valor: '4', ponto: true, tom: 'atencao' })
    const sem = listaSaude({ conferir: 0 })[0].itens.find((i) => i.rotulo === 'Conferir lançamentos')
    expect(sem?.valor).toBeUndefined()
    expect(sem?.ponto).toBeUndefined()
  })
})
