// O que o widget do Android recebe: regras puras (sem banco, sem rede, sem React).
// O widget é "burro": só desenha este JSON. Quem decide o que entra, a ordem e o que fica escondido é o servidor.
// Cobre a atenção do dia (a faixa de urgência e os "próximos dias") e as fichas do resumo (saldo, fatura, falta pagar...).
// E os cartões (projetos ativos, lista de compras, veículos, cofre, próximo compromisso).

import type { Espaco } from '@/lib/espaco/espaco'
import { descreverFaixa, ordenarPorUrgencia, rotuloDoDiaAtencao, type FonteAtencao, type ItemAtencao } from '@/lib/home/atencao'
import { separarComFaixa } from '@/lib/home/faixa'
import type { CartaoDoWidget } from './cartoes'
import type { BlocoDisponivel } from './escolha'
import type { FichaDoWidget } from './fichas'

// Muda só quando o formato quebra o que o widget instalado entende (o widget antigo continua lendo a versão que conhece).
export const VERSAO_DO_WIDGET = 1
// Quantos itens vão por lista. O resto vira só a contagem em `escondidos`, para o JSON ficar leve.
export const LIMITE_URGENTES = 10
export const LIMITE_PROXIMOS = 10

export type ItemDoWidget = {
  id: string
  fonte: FonteAtencao
  titulo: string
  detalhe: string
  // "Atrasado 2 dias", "Hoje 14:30", "Amanhã", "Qui 12/12".
  quando: string
  tom: 'ruim' | 'atencao' | null
  // Caminho dentro do app (o widget abre este destino ao tocar).
  href: string
  dependeDela: boolean
}

export type PayloadDoWidget = {
  versao: typeof VERSAO_DO_WIDGET
  // Instante em que o servidor montou (ISO), para o widget mostrar "atualizado às ...".
  geradoEm: string
  hoje: string
  espaco: Espaco
  valoresEscondidos: boolean
  faixa: { titulo: string; detalhe: string } | null
  // O resumo, na ordem pedida. Vazio quando a pessoa não vê finanças (filho) ou não há dado.
  fichas: FichaDoWidget[]
  // Os cartões, na ordem pedida. Vazio quando não há o que mostrar.
  cartoes: CartaoDoWidget[]
  urgentes: ItemDoWidget[]
  proximos: ItemDoWidget[]
  // Quantos itens ficaram de fora do limite, nas duas listas somadas.
  escondidos: number
  // Os blocos que esta pessoa pode escolher (na ordem do catálogo) e quais vêm ligados no padrão. Não depende do que ela escolheu agora.
  disponiveis: BlocoDisponivel[]
}

// "R$ 1.250,00", "R$ 120,5", "R$ 3" -> "R$ ••••". Cobre o jeito como o Levia escreve dinheiro nos avisos.
const DINHEIRO = /R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|R\$\s?\d+(?:,\d{1,2})?/g
export const textoSemValores = (texto: string): string => texto.replace(DINHEIRO, 'R$ ••••')

export type EntradaDoPayload = {
  itens: readonly ItemAtencao[]
  hoje: string
  fora: readonly FonteAtencao[]
  espaco: Espaco
  esconderValores: boolean
  geradoEm: string
  fichas?: readonly FichaDoWidget[]
  cartoes?: readonly CartaoDoWidget[]
  disponiveis?: readonly BlocoDisponivel[]
  // O bloco "Próximos dias" está ligado? (padrão: sim). A faixa de urgência vai sempre.
  proximosDias?: boolean
}

function paraWidget(i: ItemAtencao, hoje: string, esconder: boolean): ItemDoWidget {
  const limpo = (t: string) => (esconder ? textoSemValores(t) : t)
  return {
    id: i.id,
    fonte: i.fonte,
    titulo: limpo(i.titulo),
    detalhe: limpo(i.detalhe),
    quando: rotuloDoDiaAtencao(i.dia, i.hora, hoje),
    tom: i.dia < hoje ? 'ruim' : i.dia === hoje ? 'atencao' : null,
    href: i.href,
    dependeDela: i.dependeDela,
  }
}

export function montarPayloadDoWidget(e: EntradaDoPayload): PayloadDoWidget {
  // Avisos sem dia (lançamentos repetidos) ficam só na tela inicial: o widget do Android não os conhece.
  const { urgentes, proximos } = separarComFaixa(e.itens.filter((i) => !i.semDia), e.hoje, e.fora)
  const urgentesOrdenados = ordenarPorUrgencia(urgentes)
  const proximosOrdenados = ordenarPorUrgencia(proximos)
  const mostrarProximos = e.proximosDias ?? true
  return {
    versao: VERSAO_DO_WIDGET,
    geradoEm: e.geradoEm,
    hoje: e.hoje,
    espaco: e.espaco,
    valoresEscondidos: e.esconderValores,
    faixa: descreverFaixa(urgentesOrdenados, e.hoje),
    fichas: [...(e.fichas ?? [])],
    cartoes: [...(e.cartoes ?? [])],
    urgentes: urgentesOrdenados.slice(0, LIMITE_URGENTES).map((i) => paraWidget(i, e.hoje, e.esconderValores)),
    proximos: mostrarProximos ? proximosOrdenados.slice(0, LIMITE_PROXIMOS).map((i) => paraWidget(i, e.hoje, e.esconderValores)) : [],
    escondidos: Math.max(0, urgentesOrdenados.length - LIMITE_URGENTES) + (mostrarProximos ? Math.max(0, proximosOrdenados.length - LIMITE_PROXIMOS) : 0),
    disponiveis: [...(e.disponiveis ?? [])],
  }
}
