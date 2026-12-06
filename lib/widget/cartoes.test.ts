import { describe, expect, it } from 'vitest'
import type { SecaoLista } from '@/lib/lista-padrao'
import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'
import { cartaoDeProjetos, cartaoDeSecoes, LIMITE_DE_PROJETOS } from './cartoes'

const secao = (p: Partial<SecaoLista> = {}): SecaoLista => ({
  titulo: 'Lista de compras · 2 itens',
  itens: [
    { rotulo: 'Leite', descricao: '2 caixas · Mercado', href: '/quadro/compras', icone: 'lista' },
    { rotulo: 'Onix', descricao: 'Carro', href: '/veiculos/v1', icone: 'veiculo', valor: 'ABC1D23', aviso: '2 pedem atenção' },
  ],
  ...p,
})

describe('cartaoDeSecoes', () => {
  it('converte linhas, valor e aviso, mantendo o destino', () => {
    const c = cartaoDeSecoes('lista-de-compras', [secao()], false)
    expect(c).toEqual({
      id: 'lista-de-compras',
      titulo: 'Lista de compras · 2 itens',
      linhas: [
        { rotulo: 'Leite', descricao: '2 caixas · Mercado', valor: null, aviso: null, href: '/quadro/compras' },
        { rotulo: 'Onix', descricao: 'Carro', valor: 'ABC1D23', aviso: '2 pedem atenção', href: '/veiculos/v1' },
      ],
    })
  })

  it('seção sem título usa o do bloco (cofre)', () => {
    const c = cartaoDeSecoes('cofre', [{ titulo: null, itens: [{ rotulo: 'Cofre de senhas', descricao: '12 itens guardados', href: '/cofre', icone: 'cofre' }] }], false)
    expect(c?.titulo).toBe('Cofre de senhas')
  })

  it('junta a descrição e o "quando" da linha', () => {
    const c = cartaoDeSecoes('proximo-compromisso', [{ titulo: 'Próximo compromisso', itens: [{ rotulo: 'Dentista', descricao: 'Clínica', quando: 'Amanhã 09:00', href: '/quadro', icone: 'quadro' }] }], false)
    expect(c?.linhas[0].descricao).toBe('Clínica · Amanhã 09:00')
  })

  it('sem seção ou sem linha: nulo (o cartão não aparece)', () => {
    expect(cartaoDeSecoes('veiculos', null, false)).toBeNull()
    expect(cartaoDeSecoes('veiculos', [], false)).toBeNull()
    expect(cartaoDeSecoes('veiculos', [{ titulo: 'Veículos', itens: [] }], false)).toBeNull()
  })

  it('esconde valores em reais nos textos', () => {
    const c = cartaoDeSecoes('lista-de-compras', [secao({ titulo: 'Total R$ 50,00', itens: [{ rotulo: 'Presente R$ 120,00', descricao: 'até R$ 200,00', href: null, icone: 'lista' }] })], true)
    expect(JSON.stringify(c)).not.toMatch(/\d,\d{2}/)
    expect(c?.linhas[0].href).toBeNull()
  })
})

const resumo = (n: number): ResumoProjetosHome => ({
  projetos: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nome: `Projeto ${i}`, previsto: 10000, gasto: 6000, falta: 4000 })),
  faltaNoMes: 2300,
})

describe('cartaoDeProjetos', () => {
  it('mostra o que falta e o gasto de cada projeto', () => {
    const c = cartaoDeProjetos(resumo(1), false)
    expect(c?.titulo).toBe('Projetos ativos')
    expect(c?.linhas[0]).toMatchObject({ rotulo: 'Projeto 0', href: '/projetos/p0' })
    expect(c?.linhas[0].descricao).toMatch(/^Falta R\$\s4\.000,00 · Gasto R\$\s6\.000,00 de R\$\s10\.000,00$/)
  })

  it('projeto que passou do previsto, ou sem orçamento, diz isso', () => {
    const r: ResumoProjetosHome = { faltaNoMes: 0, projetos: [{ id: 'a', nome: 'A', previsto: 1000, gasto: 1500, falta: -500 }, { id: 'b', nome: 'B', previsto: 0, gasto: 0, falta: 0 }] }
    const c = cartaoDeProjetos(r, false)
    expect(c?.linhas[0].descricao).toMatch(/^Passou R\$\s500,00/)
    expect(c?.linhas[1].descricao).toMatch(/Sem orçamento previsto ainda$/)
  })

  it('mostra no máximo 5 projetos e aponta o resto', () => {
    const c = cartaoDeProjetos(resumo(LIMITE_DE_PROJETOS + 2), false)
    expect(c?.linhas).toHaveLength(LIMITE_DE_PROJETOS + 1)
    expect(c?.linhas.at(-1)).toMatchObject({ rotulo: 'Ver todos os projetos (mais 2)', href: '/projetos' })
  })

  it('sem projeto ativo: nulo', () => {
    expect(cartaoDeProjetos(null, false)).toBeNull()
    expect(cartaoDeProjetos({ projetos: [], faltaNoMes: 0 }, false)).toBeNull()
  })

  it('esconde os valores', () => {
    const c = cartaoDeProjetos(resumo(2), true)
    expect(c?.linhas[0].descricao).toBe('Falta R$ •••• · Gasto R$ •••• de R$ ••••')
  })
})
