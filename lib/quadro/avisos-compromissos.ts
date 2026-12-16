import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { diaLocal, horaLocal } from '@/lib/financas/classificar'
import { temItensDaCasa, type ItensDaCasa } from './avisos-casa'
import { adultosQueRecebemAviso, temFilhos } from './filhos-compromisso'
import { ocorrenciasEntre, somarDias, type Compromisso, type Convite, type Membro, type Ocorrencia } from './agenda'

// Regras puras dos avisos de compromisso no celular (sem banco, sem rede, sem relógio: quem chama diz que horas são).
// Três momentos (decisões do Célio em 13/12): "1 hora antes", resumo da manhã (8h) e véspera (20h).
//  - Recebe quem foi convidado e não respondeu "Não vou" (Vou, Talvez e sem resposta). O tablet nunca recebe.
//    Filho só recebe se ligou o aviso no próprio celular: sem assinatura, nada chega (isso é conferido no envio, não aqui).
//  - Na tela bloqueada aparece SÓ o título e a hora. Nunca custo previsto, valor, local ou recado.
//  - Para não repetir: o resumo das 8h lista o que começa a partir das 8h; a véspera só lista o que começa até as 10h do dia seguinte;
//    o "1 hora antes" não sai para quem começa entre 8h e 9h (o resumo já cobriu). Antes das 8h só há "1 hora antes" (o resumo sairia tarde).
//  - Compromisso sem hora (o dia todo): só véspera e resumo.
// Datas são AAAA-MM-DD e horas HH:MM, no horário de Brasília (o mesmo "sem fuso" da agenda).

export type TipoDeAvisoDeCompromisso = 'uma_hora' | 'resumo' | 'vespera'
export type Agora = { dia: string; hora: string }

export const HORA_DO_RESUMO = '08:00'
export const HORA_DA_VESPERA = '20:00'
// Véspera: só compromissos que começam até esta hora do dia seguinte (inclusive). Depois dela o resumo e o "1 hora antes" dão conta.
export const LIMITE_DA_VESPERA = '10:00'
// Começar até esta hora (inclusive) e a partir do resumo = já coberto pelo resumo, sem "1 hora antes".
export const FIM_DA_COBERTURA_DO_RESUMO = '09:00'
export const ANTECEDENCIA_EM_MINUTOS = 60
// Quantos compromissos cabem no texto antes de virar "e mais N".
export const ITENS_POR_AVISO = 3

export const URL_DO_AVISO_DE_COMPROMISSO = '/quadro'
export const TAG_DO_RESUMO = 'resumo-da-manha'
export const TAG_DA_VESPERA = 'vespera-compromissos'

export type CompromissoParaAvisar = { compromisso: Compromisso; convites: readonly Convite[]; membros: readonly Membro[] }
// `chave` é única por pessoa + momento + ocorrência: é o que a PR 2 grava para nunca avisar duas vezes.
export type AvisoParaPessoa = { userId: string; tipo: TipoDeAvisoDeCompromisso; chave: string; aviso: Aviso }
export type ItemDoAviso = { titulo: string; hora: string | null }

// ---- relógio ----

// Que dia e que hora são em Brasília. O relógio entra por parâmetro para os testes.
export function agoraEmBrasilia(instante: Date = new Date()): Agora {
  const iso = instante.toISOString()
  return { dia: diaLocal(iso), hora: horaLocal(iso) }
}

// A véspera sai a partir das 20h. Como o cron roda a cada 5 minutos, vale até as 22h (se o cron falhar às 20h, ainda dá tempo);
// a chave `vespera:<dia>` impede o aviso repetido dentro dessa janela.
export const FIM_DA_JANELA_DA_VESPERA = '22:00'
export const naJanelaDaVespera = (agora: Agora): boolean => agora.hora >= HORA_DA_VESPERA && agora.hora < FIM_DA_JANELA_DA_VESPERA

// ---- preferências ----

// `cartao` = avisos de fatura, limite e conferência do cartão (docs/passagem-avisos-cartao-orcamento.md).
// `casa` = avisos na hora da casa e da família (convite novo, tarefa e lembrete para você, pedido de permissão).
// `valores` = os avisos de adulto levam o valor (hoje, nas contas a pagar). Filho e tablet nunca recebem valor.
export type PreferenciasDeAviso = { contas: boolean; compromissos: boolean; casa: boolean; cartao: boolean; resumo: boolean; valores: boolean }
// Sem linha guardada = tudo ligado.
export const PREFERENCIAS_PADRAO: PreferenciasDeAviso = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }

// ---- quem recebe ----

// Convidados que não disseram "Não vou". Só quem ainda é membro da casa e não é o tablet; em "só adultos", só adultos.
// Compromisso de filhos (docs/passagem-compromissos-dos-filhos.md) não tem convites: quem recebe são os adultos da casa, todos, e só eles
// (filho e tablet nunca). O texto do aviso é o mesmo dos outros compromissos: título e hora, sem o nome da criança, local ou custo.
export function destinatarios(c: Pick<CompromissoParaAvisar, 'compromisso' | 'convites' | 'membros'>): string[] {
  if (temFilhos(c.compromisso)) return adultosQueRecebemAviso(c.membros)
  const papelDe = new Map(c.membros.map((m) => [m.userId, m.papel]))
  const ids = new Set<string>()
  for (const convite of c.convites) {
    if (convite.compromissoId !== c.compromisso.id || convite.resposta === 'nao_vou') continue
    const papel = papelDe.get(convite.userId)
    if (!papel || papel === 'quadro') continue
    if (c.compromisso.soAdultos && papel !== 'adulto') continue
    ids.add(convite.userId)
  }
  return [...ids]
}

// ---- texto ----

// "19:00" vira "19h"; "19:30" vira "19h30"; "09:05" vira "9h05".
export function horaCurta(hora: string): string {
  const [h, m] = hora.split(':')
  const hh = String(Number(h))
  return m === '00' ? `${hh}h` : `${hh}h${m}`
}

const textoDoItem = (i: ItemDoAviso) => (i.hora ? `${i.titulo} ${horaCurta(i.hora)}` : i.titulo)

function listar(itens: readonly ItemDoAviso[]): string {
  const mostrados = itens.slice(0, ITENS_POR_AVISO).map(textoDoItem).join(', ')
  const resto = itens.length - ITENS_POR_AVISO
  return resto > 0 ? `${mostrados} e mais ${resto}` : mostrados
}

// ---- tempo ----

// Minutos desde 1970 (sem fuso): serve só para comparar e subtrair "dia + hora".
function emMinutos(dia: string, hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return Date.parse(`${dia}T00:00:00Z`) / 60_000 + h * 60 + m
}

const itemDe = (o: Ocorrencia): ItemDoAviso => ({ titulo: o.compromisso.titulo, hora: o.compromisso.horaInicio })

// ---- 1 hora antes ----

// Roda a cada 5 minutos. Devolve quem deve ser avisado AGORA: o compromisso começa dentro de 1 hora (e ainda não começou).
// Se o cron atrasar, o aviso sai mesmo assim enquanto o compromisso não começou; depois disso, nunca (lembrete atrasado não serve).
// O envio já feito não é sabido aqui: a PR 2 descarta o que tem a mesma `chave` já gravada.
export function avisosDeUmaHoraAntes(lista: readonly CompromissoParaAvisar[], agora: Agora): AvisoParaPessoa[] {
  const agoraMin = emMinutos(agora.dia, agora.hora)
  const avisos: AvisoParaPessoa[] = []
  for (const c of lista) {
    const quem = destinatarios(c)
    if (quem.length === 0) continue
    for (const o of ocorrenciasEntre([c.compromisso], agora.dia, somarDias(agora.dia, 1))) {
      const hora = o.compromisso.horaInicio
      if (!hora) continue
      if (hora >= HORA_DO_RESUMO && hora <= FIM_DA_COBERTURA_DO_RESUMO) continue
      const inicio = emMinutos(o.dia, hora)
      if (agoraMin >= inicio || agoraMin < inicio - ANTECEDENCIA_EM_MINUTOS) continue
      for (const userId of quem) {
        avisos.push({
          userId,
          tipo: 'uma_hora',
          chave: `uma_hora:${o.compromisso.id}:${o.dia}`,
          aviso: { titulo: 'Compromisso em breve', corpo: `${o.compromisso.titulo} às ${horaCurta(hora)}.`, url: URL_DO_AVISO_DE_COMPROMISSO, tag: `compromisso:${o.compromisso.id}:${o.dia}` },
        })
      }
    }
  }
  return avisos
}

// ---- agrupar por pessoa (resumo e véspera) ----

function itensPorPessoa(lista: readonly CompromissoParaAvisar[], dia: string, entra: (hora: string | null) => boolean): Map<string, ItemDoAviso[]> {
  const ocorrencias: { o: Ocorrencia; quem: string[] }[] = []
  for (const c of lista) {
    const quem = destinatarios(c)
    if (quem.length === 0) continue
    for (const o of ocorrenciasEntre([c.compromisso], dia, dia)) if (entra(o.compromisso.horaInicio)) ocorrencias.push({ o, quem })
  }
  // Mesma ordem da agenda: o dia todo primeiro, depois por hora e por título.
  ocorrencias.sort((a, b) => (a.o.compromisso.horaInicio ?? '').localeCompare(b.o.compromisso.horaInicio ?? '') || a.o.compromisso.titulo.localeCompare(b.o.compromisso.titulo, 'pt-BR'))
  const porPessoa = new Map<string, ItemDoAviso[]>()
  for (const { o, quem } of ocorrencias) for (const u of quem) porPessoa.set(u, [...(porPessoa.get(u) ?? []), itemDe(o)])
  return porPessoa
}

// ---- resumo da manhã ----

// O que cada pessoa tem hoje para o resumo das 8h: o dia todo e o que começa às 8h ou depois.
export function itensDoResumoPorPessoa(lista: readonly CompromissoParaAvisar[], hoje: string): Map<string, ItemDoAviso[]> {
  return itensPorPessoa(lista, hoje, (hora) => hora === null || hora >= HORA_DO_RESUMO)
}

export const chaveDoResumo = (hoje: string) => `resumo:${hoje}`

// Junta os compromissos da pessoa, o que a casa tem para hoje e o aviso de contas num aviso só (premissa confirmada pelo Célio):
// "Hoje: Cinema 19h · Tarefas: Dever · Lembretes: Uniforme 7h30 · 2 em atraso · Vence hoje: Água".
// Só contas: devolve o aviso de contas como está. Só compromissos: aviso só de agenda.
export function montarResumoDaManha(itens: readonly ItemDoAviso[], contas: Aviso | null, casa: ItensDaCasa | null = null, cartao: readonly string[] = [], vencimentos: readonly string[] = []): Aviso | null {
  const doDia = temItensDaCasa(casa) ? casa : null
  if (itens.length === 0 && !doDia && cartao.length === 0 && vencimentos.length === 0) return contas
  const partes: string[] = []
  if (itens.length > 0) partes.push(`Hoje: ${listar(itens)}`)
  if (doDia && doDia.tarefas.length > 0) partes.push(`Tarefas: ${listar(doDia.tarefas)}`)
  if (doDia && doDia.lembretes.length > 0) partes.push(`Lembretes: ${listar(doDia.lembretes)}`)
  if (doDia && doDia.atrasados > 0) partes.push(`${doDia.atrasados} em atraso`)
  if (cartao.length > 0) partes.push(`Cartão: ${cartao.join(', ')}`)
  if (vencimentos.length > 0) partes.push(`Vencimentos: ${vencimentos.join(', ')}`)
  if (!contas) {
    const soAgenda = !doDia && cartao.length === 0 && vencimentos.length === 0
    return { titulo: soAgenda ? 'Compromissos de hoje' : 'Seu dia', corpo: partes.join(' · '), url: URL_DO_AVISO_DE_COMPROMISSO, tag: TAG_DO_RESUMO }
  }
  return { titulo: 'Seu dia', corpo: `${partes.join(' · ')} · ${contas.corpo}`, url: '/', tag: TAG_DO_RESUMO }
}

// ---- véspera ----

export const chaveDaVespera = (amanha: string) => `vespera:${amanha}`

// Roda às 20h. O que cada pessoa tem amanhã e merece aviso hoje: o dia todo e o que começa até as 10h.
export function avisosDaVespera(lista: readonly CompromissoParaAvisar[], hoje: string): AvisoParaPessoa[] {
  const amanha = somarDias(hoje, 1)
  const porPessoa = itensPorPessoa(lista, amanha, (hora) => hora === null || hora <= LIMITE_DA_VESPERA)
  return [...porPessoa].map(([userId, itens]) => ({
    userId,
    tipo: 'vespera' as const,
    chave: chaveDaVespera(amanha),
    aviso: { titulo: 'Compromissos de amanhã', corpo: `Amanhã: ${listar(itens)}`, url: URL_DO_AVISO_DE_COMPROMISSO, tag: TAG_DA_VESPERA },
  }))
}
