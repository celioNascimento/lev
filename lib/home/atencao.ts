// "O que pede atenção" na tela inicial: regras puras (sem banco, sem rede, sem React).
// Cada fonte (contas, agenda, tarefas...) vira um `ItemAtencao`; aqui eles são ordenados por urgência e
// separados em "Hoje" (inclui o atrasado) e "Esta semana". Quem lê o banco e monta os itens está em
// `lib/home/fontes.ts` e `components/AtencaoDaHome.tsx`.

import type { IconeLista, SecaoLista } from '@/lib/lista-padrao'
import { somarDias } from '@/lib/quadro/agenda'

export type FonteAtencao = 'conta' | 'fatura' | 'agenda' | 'lembrete' | 'tarefa' | 'pedido' | 'veiculo'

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
  href: string
  icone: IconeLista
}

// Quantos dias à frente entram em "Esta semana" (hoje + 7).
export const DIAS_DA_SEMANA = 7
// Quantos itens a tela inicial mostra antes do "Ver tudo".
export const LIMITE_DA_HOME = 5

export const dentroDoHorizonte = (dia: string, hoje: string) => dia <= somarDias(hoje, DIAS_DA_SEMANA)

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
// "Hoje" leva tudo o que é de hoje ou já passou; "Esta semana", o resto do horizonte.
export function agruparAtencao(itens: readonly ItemAtencao[], hoje: string, limite: number = Infinity): AtencaoAgrupada {
  const ordenados = ordenarPorUrgencia(itens.filter((i) => dentroDoHorizonte(i.dia, hoje)))
  const visiveis = ordenados.slice(0, limite)
  const paraLinha = (i: ItemAtencao) => ({
    rotulo: i.titulo,
    descricao: i.detalhe,
    href: i.href,
    icone: i.icone,
    valor: rotuloDoDiaAtencao(i.dia, i.hora, hoje),
    tom: i.dia < hoje ? ('ruim' as const) : i.dia === hoje ? ('atencao' as const) : undefined,
    ponto: i.dependeDela && i.dia <= hoje,
  })
  const hojeEAntes = visiveis.filter((i) => i.dia <= hoje).map(paraLinha)
  const semana = visiveis.filter((i) => i.dia > hoje).map(paraLinha)
  const secoes: SecaoLista[] = [
    { titulo: 'Hoje', itens: hojeEAntes },
    { titulo: 'Esta semana', itens: semana },
  ].filter((s) => s.itens.length > 0)
  return { secoes, total: ordenados.length, escondidos: ordenados.length - visiveis.length }
}
