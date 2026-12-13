// Atenção na tela inicial: regras puras (sem banco, sem rede, sem React).
// Cada fonte (contas, agenda, tarefas...) vira um `ItemAtencao`. Aqui eles são separados em:
//  - URGENTES (a faixa de notificação no topo, que não se move nem se desliga): o que está atrasado, é de hoje ou pede uma resposta agora;
//  - PRÓXIMOS (o bloco "Próximos dias", que cada pessoa liga, desliga e move): o resto dos próximos 7 dias.
// Quem lê o banco e monta os itens está em `lib/home/fontes.ts` e `components/AtencaoDaHome.tsx`.

import type { IconeLista, SecaoLista } from '@/lib/lista-padrao'
import { somarDias } from '@/lib/quadro/agenda'

export type FonteAtencao = 'conta' | 'fatura' | 'agenda' | 'lembrete' | 'tarefa' | 'pedido' | 'veiculo' | 'aniversario' | 'muse' | 'conciliacao'

export type ItemAtencao = {
  // Estável entre leituras (fonte + id de origem): serve de chave e desempate.
  id: string
  fonte: FonteAtencao
  titulo: string
  // Uma frase curta: "Vence hoje · R$ 120,00", "Convite sem resposta".
  detalhe: string
  // O dia que manda na urgência (AAAA-MM-DD). Antes de hoje = atrasado.
  dia: string
  hora: string | null
  // Depende de a pessoa agir (responder, confirmar, pagar), e não só de saber. Vence o empate.
  dependeDela: boolean
  // Pede uma resposta AGORA, mesmo com o dia mais à frente (convite sem resposta, fatura a confirmar, pedido de filho, tarefa para conferir).
  // É o que leva um item de data futura para a faixa de urgência.
  agora: boolean
  href: string
  icone: IconeLista
  // Aviso que não tem dia (ex.: lançamentos que parecem repetidos): nunca é urgente, fica em "Próximos dias" com o rótulo "Confira" e `dia` só serve para a ordem.
  semDia?: boolean
}

// Quantos dias à frente entram em "Esta semana" (hoje + 7).
export const DIAS_DA_SEMANA = 7
// Quantos itens a tela inicial mostra antes do "Ver tudo".
export const LIMITE_DA_HOME = 5

export const dentroDoHorizonte = (dia: string, hoje: string) => dia <= somarDias(hoje, DIAS_DA_SEMANA)

// Urgente = (atrasado ou de hoje) ou pede resposta agora. O resto dos próximos dias não vira notificação.
export const ehUrgente = (i: ItemAtencao, hoje: string) => !i.semDia && (i.dia <= hoje || i.agora)

export function separarUrgencia(itens: readonly ItemAtencao[], hoje: string): { urgentes: ItemAtencao[]; proximos: ItemAtencao[] } {
  const noHorizonte = itens.filter((i) => dentroDoHorizonte(i.dia, hoje))
  return { urgentes: noHorizonte.filter((i) => ehUrgente(i, hoje)), proximos: noHorizonte.filter((i) => !ehUrgente(i, hoje)) }
}

// O texto da faixa fechada: "3 coisas pedem atenção" e, embaixo, de que tipo ("1 atrasada · 1 para hoje · 1 para responder"). Sem urgência: nulo (a faixa some).
export function descreverFaixa(urgentes: readonly ItemAtencao[], hoje: string): { titulo: string; detalhe: string } | null {
  if (urgentes.length === 0) return null
  const atrasadas = urgentes.filter((i) => i.dia < hoje).length
  const deHoje = urgentes.filter((i) => i.dia === hoje).length
  const responder = urgentes.filter((i) => i.dia > hoje).length
  const partes = [atrasadas > 0 && `${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`, deHoje > 0 && `${deHoje} para hoje`, responder > 0 && `${responder} para responder`].filter(Boolean)
  return { titulo: `${urgentes.length} ${urgentes.length === 1 ? 'coisa pede' : 'coisas pedem'} atenção`, detalhe: partes.join(' · ') }
}

// Mais urgente primeiro: dia (atrasado vem antes de hoje, hoje antes de amanhã); no mesmo dia, o que depende da pessoa;
// depois a hora (sem hora vai para o fim do dia); por fim o título e o id, para a ordem nunca mudar sozinha.
export function ordenarPorUrgencia(itens: readonly ItemAtencao[]): ItemAtencao[] {
  return [...itens].sort(
    (a, b) =>
      a.dia.localeCompare(b.dia) ||
      Number(b.dependeDela) - Number(a.dependeDela) ||
      (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') ||
      a.titulo.localeCompare(b.titulo, 'pt-BR') ||
      a.id.localeCompare(b.id),
  )
}

export type AtencaoAgrupada = { secoes: SecaoLista[]; total: number; escondidos: number }

// Rótulo curto do dia, para a linha ("Atrasado 2 dias", "Hoje 14:30", "Amanhã", "Qui 12/12").
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)

export function rotuloDoDiaAtencao(dia: string, hora: string | null, hoje: string): string {
  const d = diasEntre(dia, hoje)
  const h = hora ? ` ${hora}` : ''
  if (d < 0) return `Atrasado ${-d} ${d === -1 ? 'dia' : 'dias'}`
  if (d === 0) return `Hoje${h}`
  if (d === 1) return `Amanhã${h}`
  return `${SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${dia.slice(8, 10)}/${dia.slice(5, 7)}${h}`
}

// Ordena, corta no horizonte, mostra só os `limite` primeiros (sem limite = todos) e separa em dois cards.
// "Hoje" leva tudo o que é de hoje ou já passou; o outro card (`tituloFuturo`) leva o resto do horizonte.
export function agruparAtencao(itens: readonly ItemAtencao[], hoje: string, limite: number = Infinity, tituloFuturo = 'Esta semana'): AtencaoAgrupada {
  const ordenados = ordenarPorUrgencia(itens.filter((i) => dentroDoHorizonte(i.dia, hoje)))
  const visiveis = ordenados.slice(0, limite)
  const paraLinha = (i: ItemAtencao) => ({
    rotulo: i.titulo,
    descricao: i.detalhe,
    href: i.href,
    icone: i.icone,
    quando: i.semDia ? 'Confira' : rotuloDoDiaAtencao(i.dia, i.hora, hoje),
    tom: i.semDia ? undefined : i.dia < hoje ? ('ruim' as const) : i.dia === hoje ? ('atencao' as const) : undefined,
    ponto: i.dependeDela && ehUrgente(i, hoje),
  })
  const hojeEAntes = visiveis.filter((i) => i.dia <= hoje).map(paraLinha)
  const semana = visiveis.filter((i) => i.dia > hoje).map(paraLinha)
  const secoes: SecaoLista[] = [
    { titulo: 'Hoje', itens: hojeEAntes },
    { titulo: tituloFuturo, itens: semana },
  ].filter((s) => s.itens.length > 0)
  return { secoes, total: ordenados.length, escondidos: ordenados.length - visiveis.length }
}
