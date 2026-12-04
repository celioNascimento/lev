import { describe, expect, it } from 'vitest'
import { itemDeTag } from './financas/tags-lista'
import { itemDeProjeto } from './projetos/lista'
import { itemDeVeiculo } from './veiculos/lista'
import type { Veiculo } from './veiculos/tipos'

const veiculo: Veiculo = { id: 'a1', tipo: 'carro', apelido: 'Argo', marca: 'Fiat', modelo: 'Argo', ano: 2021, placa: 'ABC1234', combustivel: null, valorCompra: null, dataCompra: null, arquivado: false }

describe('linhas de dados no modelo de lista', () => {
  it('projeto: tipo, situação e itens na descrição; previsto à direita; leva à tela dele', () => {
    const item = itemDeProjeto({ id: 'p1', nome: 'Reforma', tipo: 'obra', status: 'andando', observacao: null }, 4000.5, 2)
    expect(item).toMatchObject({ rotulo: 'Reforma', href: '/projetos/p1', icone: 'projetos' })
    expect(item.descricao).toBe('Obra ou reforma · Em andamento · 2 itens')
    expect(item.valor).toMatch(/4\.000,50/)
  })

  it('veículo: placa à direita e etiqueta de atenção só quando há', () => {
    expect(itemDeVeiculo(veiculo)).toMatchObject({ rotulo: 'Argo', href: '/veiculos/a1', descricao: 'Carro · Fiat Argo · 2021', valor: 'ABC-1234' })
    expect(itemDeVeiculo(veiculo).aviso).toBeUndefined()
    expect(itemDeVeiculo(veiculo, 1).aviso).toBe('1 pede atenção')
    expect(itemDeVeiculo(veiculo, 3).aviso).toBe('3 pedem atenção')
    expect(itemDeVeiculo({ ...veiculo, placa: null }).valor).toBeUndefined()
  })

  it('tag: número de compras, período e "fora da média" na descrição; total à direita', () => {
    const base = { id: 't1', nome: 'Viagem', inicio: null, fim: null, foraDaMedia: false }
    expect(itemDeTag(base, 100, 1)).toMatchObject({ rotulo: 'Viagem', href: '/contas/tags/t1', icone: 'tag', descricao: '1 compra' })
    expect(itemDeTag({ ...base, foraDaMedia: true }, 100, 3).descricao).toBe('3 compras · fora da média')
    expect(itemDeTag({ ...base, inicio: '2026-12-01', fim: '2026-12-10' }, 100, 2).descricao).toMatch(/^2 compras · .+ a .+$/)
  })
})
