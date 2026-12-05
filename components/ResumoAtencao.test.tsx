import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ManutencaoDaTela, PlanoVisto } from '@/lib/veiculos/manutencao-tela'
import type { VencimentosDaTela, VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { itensDeAtencao, ResumoAtencao } from './ResumoAtencao'

const venc = (o: Partial<VencimentoVisto>): VencimentoVisto => ({ id: 'x', tipo: 'ipva', nome: 'IPVA', venceEm: '2026-12-10', estado: 'perto', texto: 'Vence em 5 dias', contaId: null, valorPago: null, pagoEm: null, anteriores: [], ...o })
const plano = (o: Partial<PlanoVisto>): PlanoVisto => ({ id: 'p', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12, estado: 'atrasada', texto: 'Atrasada 500 km', ultimaData: null, ultimoKm: null, ...o })
const vencimentos = (itens: VencimentoVisto[]): VencimentosDaTela => ({ itens, faltam: [], atencao: itens.length })
const manutencao = (planos: PlanoVisto[]): ManutencaoDaTela => ({ planos, servicos: [], sugestoes: [], atencao: planos.length })

describe('ResumoAtencao', () => {
  it('sem nada pedindo atenção, diz que está tudo bem', () => {
    render(<ResumoAtencao veiculoId="v1" />)
    expect(screen.getByText('Nada pede atenção agora.')).toBeTruthy()
  })

  it('junta vencimentos e manutenção, ignorando o que está em dia, e põe o urgente primeiro', () => {
    const itens = itensDeAtencao(
      vencimentos([venc({ id: 'a', nome: 'Seguro', estado: 'em_dia' }), venc({ id: 'b', nome: 'IPVA', estado: 'perto' })]),
      manutencao([plano({ id: 'c', nome: 'Pneus', estado: 'em_dia' }), plano({ id: 'd', nome: 'Óleo e filtro', estado: 'atrasada' })]),
    )
    expect(itens.map((i) => i.nome)).toEqual(['Óleo e filtro', 'IPVA'])
  })

  it('item de manutenção leva à aba Manutenção', () => {
    render(<ResumoAtencao veiculoId="v1" manutencao={manutencao([plano({})])} />)
    expect(screen.getByText('Óleo e filtro')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver' }).getAttribute('href')).toBe('/veiculos/v1?aba=manutencao')
  })
})
