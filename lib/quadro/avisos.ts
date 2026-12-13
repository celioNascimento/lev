import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { horaCurta } from './avisos-compromissos'
import type { Situacao } from './pedidos'

// Os textos dos avisos do Quadro no celular. Na tela bloqueada aparece pouco: nunca dinheiro, nunca o recado.
export const URL_PEDIDOS = '/quadro/pedidos'
const TITULO = 'Quadro da família'

export const avisoNovoPedido = (nomeDoFilho: string | null): Aviso => ({
  titulo: TITULO,
  corpo: `${nomeDoFilho?.trim() || 'Um dos filhos'} fez um pedido de permissão.`,
  url: URL_PEDIDOS,
  tag: 'quadro-pedidos',
})

// O filho só é avisado quando a resposta é liberada (os adultos viram e responderam).
export const avisoRespostaDoPedido = (situacao: Exclude<Situacao, 'aberto'>): Aviso => ({
  titulo: TITULO,
  corpo: situacao === 'aprovado' ? 'Seu pedido tem resposta: pode!' : situacao === 'negado' ? 'Seu pedido tem resposta.' : 'Seus pais vão conversar sobre o seu pedido.',
  url: URL_PEDIDOS,
  tag: 'quadro-pedidos',
})

// ---- avisos na hora (chave "Casa e família") ----
// Só título e data/hora, como nos outros avisos: nunca custo, local ou recado.

// "2026-12-24" -> "24/12"
export function diaCurto(dia: string): string {
  const [, mes, d] = dia.split('-')
  return `${d}/${mes}`
}

const quando = (dia: string, hora: string | null) => `${diaCurto(dia)}${hora ? ` ${horaCurta(hora)}` : ''}`

export const avisoNovoConvite = (c: { titulo: string; dia: string; horaInicio: string | null }): Aviso => ({
  titulo: TITULO,
  corpo: `Convite: ${c.titulo}, ${quando(c.dia, c.horaInicio)}`,
  url: '/quadro',
  tag: 'quadro-convite',
})

export const avisoNovaTarefa = (t: { titulo: string; prazo: string }): Aviso => ({
  titulo: TITULO,
  corpo: `Tarefa nova para você: ${t.titulo}, até ${diaCurto(t.prazo)}`,
  url: '/quadro/tarefas',
  tag: 'quadro-tarefa',
})

// O lembrete chegou na hora marcada (cron de 5 minutos). Só título e hora; a tag é por vez, para não trocar o aviso de outra vez.
export const avisoDoLembreteNaHora = (l: { id: string; titulo: string; dia: string; hora: string }): Aviso => ({
  titulo: TITULO,
  corpo: `Lembrete: ${l.titulo}, ${horaCurta(l.hora)}`,
  url: '/quadro/lembretes',
  tag: `lembrete:${l.id}:${l.dia}`,
})

export const avisoNovoLembrete =(l: { titulo: string; dia: string; hora: string | null }): Aviso => ({
  titulo: TITULO,
  corpo: `Lembrete novo para você: ${l.titulo}, ${quando(l.dia, l.hora)}`,
  url: '/quadro/lembretes',
  tag: 'quadro-lembrete',
})
