import { describe, expect, it } from 'vitest'
import { avisoDoLembreteNaHora, avisoNovaTarefa, avisoNovoConvite, avisoNovoLembrete, avisoNovoPedido, avisoRespostaDoPedido, diaCurto } from './avisos'

describe('avisos do Quadro', () => {
  it('novo pedido: avisa os adultos sem dizer o que foi pedido', () => {
    const a = avisoNovoPedido('Léo')
    expect(a.corpo).toBe('Léo fez um pedido de permissão.')
    expect(a.url).toBe('/quadro/pedidos')
    expect(avisoNovoPedido(null).corpo).toContain('Um dos filhos')
  })
  it('resposta: a tela bloqueada não revela a decisão negativa nem o recado', () => {
    expect(avisoRespostaDoPedido('aprovado').corpo).toContain('pode')
    expect(avisoRespostaDoPedido('negado').corpo).toBe('Seu pedido tem resposta.')
    expect(avisoRespostaDoPedido('conversar').corpo).toContain('conversar')
  })
})

describe('avisos na hora da casa e da família', () => {
  it('diaCurto mostra dia e mês', () => {
    expect(diaCurto('2026-12-24')).toBe('24/12')
  })
  it('convite leva só título, dia e hora', () => {
    expect(avisoNovoConvite({ titulo: 'Jantar', dia: '2026-12-24', horaInicio: '19:30' })).toMatchObject({ corpo: 'Convite: Jantar, 24/12 19h30', url: '/quadro', tag: 'quadro-convite' })
    expect(avisoNovoConvite({ titulo: 'Festa', dia: '2026-12-24', horaInicio: null }).corpo).toBe('Convite: Festa, 24/12')
  })
  it('tarefa e lembrete apontam para a própria tela', () => {
    expect(avisoNovaTarefa({ titulo: 'Dever', prazo: '2026-12-07' })).toMatchObject({ corpo: 'Tarefa nova para você: Dever, até 07/12', url: '/quadro/tarefas' })
    expect(avisoNovoLembrete({ titulo: 'Uniforme', dia: '2026-12-05', hora: '07:30' })).toMatchObject({ corpo: 'Lembrete novo para você: Uniforme, 05/12 7h30', url: '/quadro/lembretes' })
  })

  it('lembrete na hora marcada: só título e hora, com tag própria por vez', () => {
    const a = avisoDoLembreteNaHora({ id: 'l1', titulo: 'Uniforme', dia: '2026-12-14', hora: '07:30' })
    expect(a).toMatchObject({ corpo: 'Lembrete: Uniforme, 7h30', url: '/quadro/lembretes', tag: 'lembrete:l1:2026-12-14' })
    expect(avisoDoLembreteNaHora({ id: 'l1', titulo: 'Remédio da vó', dia: '2026-12-14', hora: '19:00' }).corpo).toBe('Lembrete: Remédio da vó, 19h')
  })
})
