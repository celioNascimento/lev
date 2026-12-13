import { describe, expect, it } from 'vitest'
import { ACOES_LISTA_PROJETOS, ACOES_LISTA_VEICULOS, ACOES_POR_MODULO, ACOES_TELA_PROJETO, acoesTelaVeiculo, MENU_LEV } from './menu-lev'

const caminhos = (secoes: typeof MENU_LEV) => secoes.flatMap((s) => s.itens).flatMap((i) => (i.href ? [i.href] : []))

describe('menu do Levia (☰)', () => {
  it('leva ao Início, a Contas, a Investimentos, às Análises, a Projetos, a Veículos, ao Cofre, ao Quadro, à personalização da tela inicial, às Configurações, ao cadastro de outro aparelho e à troca de senha', () => {
    const itens = MENU_LEV.flatMap((s) => s.itens)
    expect(itens.map((i) => [i.rotulo, i.href])).toEqual([
      ['Início', '/'],
      ['Contas', '/contas'],
      ['Investimentos', '/contas/investimentos'],
      ['Análises', '/analises'],
      ['Projetos', '/projetos'],
      ['Veículos', '/veiculos'],
      ['Cofre de senhas', '/cofre'],
      ['Quadro da família', '/quadro'],
      ['Personalizar tela inicial', '/personalizar'],
      ['Configurações', '/contas/configuracoes'],
      ['Cadastrar outro aparelho', '/seguranca/configurar'],
      ['Trocar senha', '/seguranca/senha'],
    ])
  })

  it('não repete as ações da tela (lançar, categorias...)', () => {
    const doMenu = new Set(caminhos(MENU_LEV))
    for (const c of caminhos(ACOES_POR_MODULO.contas)) expect(doMenu.has(c)).toBe(false)
  })
})

describe('ações da tela (⋮)', () => {
  it('Contas: só a ação rápida (lançar à mão); para onde ir fica nas listas das telas', () => {
    expect(caminhos(ACOES_POR_MODULO.contas)).toEqual(['/contas/lancamento'])
  })

  it('todo caminho é interno e não há dois iguais', () => {
    const todos = [...caminhos(MENU_LEV), ...caminhos(ACOES_POR_MODULO.contas)]
    for (const c of todos) expect(c.startsWith('/')).toBe(true)
    expect(new Set(todos).size).toBe(todos.length)
  })

  it('Projetos ainda não tem ações', () => {
    expect(ACOES_POR_MODULO.projetos).toEqual([])
    expect(ACOES_LISTA_PROJETOS[0].itens[0].href).toBe('/projetos?novo=1')
    expect(ACOES_TELA_PROJETO[0].itens.map((i) => i.href)).toEqual(['#orcamento', '#plano'])
  })

  it('Veículos: o ⋮ da lista leva ao formulário de novo veículo', () => {
    expect(ACOES_POR_MODULO.veiculos).toEqual([])
    expect(ACOES_LISTA_VEICULOS[0].itens[0].href).toBe('/veiculos?novo=1')
  })

  it('Veículos: o ⋮ da tela de um veículo abre os formulários de abastecimento, serviço, gasto e km', () => {
    expect(acoesTelaVeiculo('v1')[0].itens.map((i) => i.href)).toEqual(['/veiculos/v1?abastecer=1', '/veiculos/v1?servico=1', '/veiculos/v1?gasto=1', '/veiculos/v1?km=1'])
  })
})
