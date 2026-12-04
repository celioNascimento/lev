import { describe, expect, it } from 'vitest'
import { ICONES_LISTA } from '../components/icones-lista'
import { FERRAMENTAS, ferramentasDoPapel, listaDasFerramentas, type Ferramenta } from './ferramentas'

describe('FERRAMENTAS', () => {
  it('tem as ferramentas planejadas, sem ids repetidos', () => {
    const ids = FERRAMENTAS.map((f) => f.id)
    expect(ids).toEqual(['banco', 'planejamento', 'cofre', 'quadro', 'veiculo'])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('Projetos e planejamento está disponível e leva para /projetos', () => {
    const f = FERRAMENTAS.find((x) => x.id === 'planejamento')
    expect(f).toMatchObject({ disponivel: true, href: '/projetos' })
  })

  it('Veículos está disponível e leva para /veiculos', () => {
    const f = FERRAMENTAS.find((x) => x.id === 'veiculo')
    expect(f).toMatchObject({ disponivel: true, href: '/veiculos' })
  })

  it('todas têm título e descrição preenchidos', () => {
    for (const f of FERRAMENTAS) {
      expect(f.titulo.trim()).not.toBe('')
      expect(f.descricao.trim()).not.toBe('')
    }
  })
})

describe('ferramentasDoPapel', () => {
  it('filho e tablet não veem Veículos; adulto e papel desconhecido veem tudo', () => {
    expect(ferramentasDoPapel('filho').map((f) => f.id)).not.toContain('veiculo')
    expect(ferramentasDoPapel('quadro').map((f) => f.id)).not.toContain('veiculo')
    expect(ferramentasDoPapel('adulto')).toEqual(FERRAMENTAS)
    expect(ferramentasDoPapel(null)).toEqual(FERRAMENTAS)
  })
})

describe('listaDasFerramentas (home)', () => {
  it('um card "Ferramentas", uma linha por ferramenta, com descrição, caminho e ícone conhecido', () => {
    const [secao, ...resto] = listaDasFerramentas(FERRAMENTAS)
    expect(resto).toEqual([])
    expect(secao.titulo).toBe('Ferramentas')
    expect(secao.itens.map((i) => i.href)).toEqual(['/contas', '/projetos', '/cofre', '/quadro', '/veiculos'])
    for (const i of secao.itens) {
      expect(i.descricao).toBeTruthy()
      expect(ICONES_LISTA[i.icone]).toBeTruthy()
    }
  })

  it('segue o papel: filho não vê a linha de Veículos', () => {
    const rotulos = listaDasFerramentas(ferramentasDoPapel('filho'))[0].itens.map((i) => i.rotulo)
    expect(rotulos).not.toContain('Veículos')
  })

  it('ferramenta sem tela fica apagada, sem caminho, com "Em breve"', () => {
    const f: Ferramenta = { id: 'banco', titulo: 'Futura', descricao: 'Ainda não existe.', icone: 'contas', disponivel: false }
    expect(listaDasFerramentas([f])[0].itens[0]).toMatchObject({ rotulo: 'Futura', href: null, nota: 'Em breve' })
  })
})
