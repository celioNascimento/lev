import { describe, expect, it } from 'vitest'
import type { Compromisso, Ocorrencia } from '@/lib/quadro/agenda'
import type { ItemCompra } from '@/lib/quadro/compras'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { horaDeAgora, secoesDeCofre, secoesDeCompras, secoesDeVeiculos, secoesDoProximoCompromisso } from './modulos'

const compra = (n: number, o: Partial<ItemCompra> = {}): ItemCompra => ({ id: `c${n}`, nome: `Item ${n}`, loja: null, quantidade: null, comprado: false, compradoPor: null, criadaEm: `2026-12-0${n}T10:00:00Z`, ...o })
const veic = (id: string, o: Partial<Veiculo> = {}): Veiculo => ({ id, tipo: 'carro', apelido: id, marca: null, modelo: null, ano: null, placa: null, combustivel: null, valorCompra: null, dataCompra: null, arquivado: false, ...o })

describe('secoesDeCompras', () => {
  it('lista vazia (ou só itens comprados) diz que não há nada e leva à lista', () => {
    for (const itens of [[], [compra(1, { comprado: true })]]) {
      const [s] = secoesDeCompras(itens)
      expect(s.itens).toHaveLength(1)
      expect(s.itens[0]).toMatchObject({ rotulo: 'Nada para comprar', href: '/quadro/compras' })
    }
  })

  it('mostra só o que falta comprar, o mais antigo primeiro, com quantidade e loja', () => {
    const [s] = secoesDeCompras([compra(3), compra(1, { quantidade: '2 caixas', loja: 'Mercado' }), compra(2, { comprado: true })])
    expect(s.titulo).toBe('Lista de compras · 2 itens')
    expect(s.itens.map((i) => i.rotulo)).toEqual(['Item 1', 'Item 3'])
    expect(s.itens[0].descricao).toBe('2 caixas · Mercado')
    expect(s.itens[1].descricao).toBeUndefined()
  })

  it('um item só usa o singular', () => {
    expect(secoesDeCompras([compra(1)])[0].titulo).toBe('Lista de compras · 1 item')
  })

  it('corta no limite e avisa quantos faltam, levando à lista', () => {
    const itens = [1, 2, 3, 4, 5, 6, 7].map((n) => compra(n))
    const [s] = secoesDeCompras(itens)
    expect(s.itens).toHaveLength(6)
    expect(s.itens[5]).toMatchObject({ rotulo: 'Ver a lista toda (mais 2)', href: '/quadro/compras' })
  })
})

describe('secoesDeVeiculos', () => {
  it('sem veículo ativo, nada (o bloco não aparece)', () => {
    expect(secoesDeVeiculos([])).toEqual([])
    expect(secoesDeVeiculos([{ veiculo: veic('velho', { arquivado: true }), atencao: 0 }])).toEqual([])
  })

  it('usa a mesma linha da lista de Veículos, com o aviso, e põe quem pede atenção primeiro', () => {
    const [s] = secoesDeVeiculos([{ veiculo: veic('moto', { tipo: 'moto' }), atencao: 0 }, { veiculo: veic('onix', { placa: 'ABC1D23' }), atencao: 2 }])
    expect(s.titulo).toBe('Veículos')
    expect(s.itens.map((i) => i.rotulo)).toEqual(['onix', 'moto'])
    expect(s.itens[0]).toMatchObject({ aviso: '2 pedem atenção', href: '/veiculos/onix', icone: 'veiculo' })
    expect(s.itens[1].aviso).toBeUndefined()
  })

  it('corta no limite e leva à lista de veículos', () => {
    const muitos = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ veiculo: veic(id), atencao: 0 }))
    const [s] = secoesDeVeiculos(muitos)
    expect(s.itens).toHaveLength(6)
    expect(s.itens[5]).toMatchObject({ rotulo: 'Ver todos os veículos (mais 1)', href: '/veiculos' })
  })
})

describe('secoesDeCofre', () => {
  it('mostra só a contagem, no singular e no plural', () => {
    expect(secoesDeCofre(12)[0].itens[0]).toMatchObject({ rotulo: 'Cofre de senhas', descricao: '12 itens guardados', href: '/cofre', icone: 'cofre' })
    expect(secoesDeCofre(1)[0].itens[0].descricao).toBe('1 item guardado')
  })

  it('cofre vazio diz isso; sem número (leitura indisponível) fica só o atalho', () => {
    expect(secoesDeCofre(0)[0].itens[0].descricao).toBe('Nenhum item guardado ainda.')
    expect(secoesDeCofre(null)[0].itens[0].descricao).toBe('Toque para abrir o cofre.')
  })

  it('nunca carrega senha, usuário ou nome de site: só rótulo, contagem e rota', () => {
    expect(Object.keys(secoesDeCofre(3)[0].itens[0]).sort()).toEqual(['descricao', 'href', 'icone', 'rotulo'])
  })
})

describe('secoesDoProximoCompromisso', () => {
  const comp = (id: string, dia: string, o: Partial<Compromisso> = {}): Ocorrencia => ({ dia, compromisso: { id, titulo: id, dia, horaInicio: null, horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: null, ...o } })
  const hoje = '2026-12-04'

  it('sem compromisso diz isso e leva à agenda', () => {
    expect(secoesDoProximoCompromisso([], hoje, '10:00')[0].itens[0]).toMatchObject({ rotulo: 'Nenhum compromisso', href: '/quadro' })
  })

  it('mostra o primeiro, com dia, hora e local, e leva à agenda', () => {
    const [s] = secoesDoProximoCompromisso([comp('Dentista', '2026-12-05', { horaInicio: '09:00', local: 'Centro' })], hoje, '10:00')
    expect(s.titulo).toBe('Próximo compromisso')
    expect(s.itens).toHaveLength(1)
    expect(s.itens[0]).toMatchObject({ rotulo: 'Dentista', descricao: 'Amanhã 09:00 · Centro', href: '/quadro', icone: 'quadro' })
  })

  it('compromisso de hoje que já terminou não é o próximo; o que está em andamento ainda é', () => {
    const passado = comp('Manhã', hoje, { horaInicio: '08:00', horaFim: '09:00' })
    const andando = comp('Reunião', hoje, { horaInicio: '09:30', horaFim: '11:00' })
    expect(secoesDoProximoCompromisso([passado], hoje, '10:00')[0].itens[0].rotulo).toBe('Nenhum compromisso')
    expect(secoesDoProximoCompromisso([passado, andando], hoje, '10:00')[0].itens[0].rotulo).toBe('Reunião')
  })

  it('compromisso de hoje sem hora vale o dia todo e vem antes dos de outros dias', () => {
    const [s] = secoesDoProximoCompromisso([comp('Amanhã', '2026-12-05', { horaInicio: '07:00' }), comp('Feriado', hoje)], hoje, '23:00')
    expect(s.itens[0]).toMatchObject({ rotulo: 'Feriado', descricao: 'Hoje' })
  })

  it('ordena por dia e hora e avisa quantos vêm depois', () => {
    const [s] = secoesDoProximoCompromisso([comp('C', '2026-12-06'), comp('B', '2026-12-05', { horaInicio: '15:00' }), comp('A', '2026-12-05', { horaInicio: '08:00' })], hoje, '10:00')
    expect(s.itens.map((i) => i.rotulo)).toEqual(['A', 'Ver a agenda (mais 2)'])
  })
})

describe('horaDeAgora', () => {
  it('devolve HH:MM no fuso de São Paulo (UTC-3)', () => {
    expect(horaDeAgora(new Date('2026-12-06T18:05:00.000Z'))).toBe('15:05')
    expect(horaDeAgora(new Date('2026-12-06T02:30:00.000Z'))).toBe('23:30')
  })
})
