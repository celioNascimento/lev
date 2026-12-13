import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import {
  avisoDeCartao,
  chaveDaConferencia,
  ehAvisoSeparado,
  eventosDeCartao,
  linhaDaConferencia,
  linhaDoResumo,
  prefixoDaConferencia,
  quantidadeGuardada,
  type EntradaDaCasa,
  type EventoDeCartao,
} from '@/lib/financas/avisos-cartao'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { Envio } from './avisos-compromissos'

// Avisos de cartão e fatura no celular, uma vez por dia (8h, junto com o aviso de contas).
// Sem banco e sem rede aqui: tudo entra por interface, para testar. Roda com o cliente de SERVIÇO (cron).
// Quem recebe: os ADULTOS da casa que mantêm ligada a chave "Cartão e orçamento" (Família avisa os dois; Meu avisa só o dono). Filho e tablet nunca.
// O valor só aparece para quem mantém ligado "Mostrar valores".

export type CasaParaAvisar = { casaId: string; adultos: string[] }
export type DadosDaCasa = Omit<EntradaDaCasa, 'hoje'> & { conferencia: number }

export interface AvisosCartaoRepo {
  // Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas).
  casas(): Promise<CasaParaAvisar[]>
  // Cartões, faturas e lançamentos de UMA casa. Se falhar, só essa casa fica sem aviso.
  dados(casaId: string, hoje: string): Promise<DadosDaCasa>
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (é isso que garante "uma vez por fatura").
  reservar(envios: Envio[]): Promise<Envio[]>
  chavesDoUsuario(userId: string, prefixo: string): Promise<string[]>
  apagarChaves(userId: string, chaves: string[]): Promise<void>
}

export type AvisoSeparado = { userIds: string[]; aviso: Aviso }
export type ResultadoDeCartao = {
  // Avisos próprios (fatura vence, fatura fechou sem total): saem logo, fora do resumo.
  separados: AvisoSeparado[]
  // Frases para o resumo das 8h, por pessoa (limite alto, fatura que não confere, conferência pendente).
  resumo: Map<string, string[]>
}

const querCartao = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).cartao
const querValor = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).valores

export async function montarAvisosDeCartao(repo: AvisosCartaoRepo, hoje: string): Promise<ResultadoDeCartao> {
  const resultado: ResultadoDeCartao = { separados: [], resumo: new Map() }
  const casas = await repo.casas()
  if (casas.length === 0) return resultado
  const prefs = await repo.preferencias()
  const juntar = (userId: string, linha: string) => resultado.resumo.set(userId, [...(resultado.resumo.get(userId) ?? []), linha])

  for (const { casaId, adultos } of casas) {
    const quem = adultos.filter((u) => querCartao(prefs, u))
    if (quem.length === 0) continue
    try {
      const dados = await repo.dados(casaId, hoje)
      await avisarEventos(repo, quem, eventosDeCartao({ hoje, ...dados }), prefs, resultado, juntar)
      await avisarConferencia(repo, casaId, quem, dados.conferencia, juntar)
    } catch (e) {
      // Uma casa com leitura falha não derruba as outras.
      console.error('Falha nos avisos de cartão de uma casa:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return resultado
}

async function avisarEventos(
  repo: AvisosCartaoRepo,
  quem: string[],
  eventos: EventoDeCartao[],
  prefs: ReadonlyMap<string, PreferenciasDeAviso>,
  resultado: ResultadoDeCartao,
  juntar: (userId: string, linha: string) => void,
): Promise<void> {
  for (const ev of eventos) {
    const novos = await repo.reservar(quem.map((userId) => ({ userId, chave: ev.chave })))
    if (novos.length === 0) continue
    const destinatarios = novos.map((n) => n.userId)
    if (ehAvisoSeparado(ev.tipo)) {
      // Quem quer valor e quem não quer recebem textos diferentes.
      const comValor = destinatarios.filter((u) => querValor(prefs, u))
      const semValor = destinatarios.filter((u) => !querValor(prefs, u))
      if (comValor.length > 0) resultado.separados.push({ userIds: comValor, aviso: avisoDeCartao(ev, true) })
      if (semValor.length > 0) resultado.separados.push({ userIds: semValor, aviso: avisoDeCartao(ev, false) })
    } else {
      for (const userId of destinatarios) {
        const linha = linhaDoResumo(ev, querValor(prefs, userId))
        if (linha) juntar(userId, linha)
      }
    }
  }
}

// Conferência pendente: só entra no resumo quando o total AUMENTA em relação ao último aviso. Quando o total muda, a chave guardada
// acompanha (se cair porque a pessoa resolveu, o próximo aumento volta a avisar).
async function avisarConferencia(repo: AvisosCartaoRepo, casaId: string, quem: string[], quantidade: number, juntar: (userId: string, linha: string) => void): Promise<void> {
  for (const userId of quem) {
    const chaves = await repo.chavesDoUsuario(userId, prefixoDaConferencia(casaId))
    const anterior = quantidadeGuardada(casaId, chaves)
    if (quantidade === anterior) continue
    if (chaves.length > 0) await repo.apagarChaves(userId, chaves)
    if (quantidade <= 0) continue
    const novos = await repo.reservar([{ userId, chave: chaveDaConferencia(casaId, quantidade) }])
    if (quantidade > anterior && novos.length > 0) juntar(userId, linhaDaConferencia(quantidade))
  }
}
