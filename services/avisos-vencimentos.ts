import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { avisoDeVencimento, ehAvisoSeparadoDeVencimento, eventosDeVencimento, linhaDoResumoDeVencimento, type VencimentoParaAvisar } from '@/lib/veiculos/avisos-vencimentos'
import type { AvisoSeparado, CasaParaAvisar } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Avisos de vencimento de veículo no celular, uma vez por dia (8h, junto com o aviso de contas). docs/passagem-avisos-vencimentos.md.
// Sem banco e sem rede aqui: tudo entra por interface, para testar. Roda com o cliente de SERVIÇO (cron).
// Quem recebe: os ADULTOS da casa que mantêm ligada a chave "Contas e agenda" (Família avisa os dois; Meu avisa só o dono). Filho e tablet nunca.
// Sem valor no texto.

export interface AvisosVencimentosRepo {
  // Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas).
  casas(): Promise<CasaParaAvisar[]>
  // Vencimentos de veículo de UMA casa (sem a CNH). Se falhar, só essa casa fica sem aviso.
  vencimentos(casaId: string): Promise<VencimentoParaAvisar[]>
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (é isso que garante "um aviso por marco").
  reservar(envios: Envio[]): Promise<Envio[]>
}

export type ResultadoDeVencimentos = {
  // Avisos próprios (véspera, dia e vencido): saem logo, fora do resumo.
  separados: AvisoSeparado[]
  // Frases para o resumo das 8h, por pessoa (30 e 7 dias antes).
  resumo: Map<string, string[]>
}

const querAviso = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).contas

export async function montarAvisosDeVencimentos(repo: AvisosVencimentosRepo, hoje: string): Promise<ResultadoDeVencimentos> {
  const resultado: ResultadoDeVencimentos = { separados: [], resumo: new Map() }
  const casas = await repo.casas()
  if (casas.length === 0) return resultado
  const prefs = await repo.preferencias()

  for (const { casaId, adultos } of casas) {
    const quem = adultos.filter((u) => querAviso(prefs, u))
    if (quem.length === 0) continue
    try {
      const eventos = eventosDeVencimento(await repo.vencimentos(casaId), hoje)
      for (const ev of eventos) {
        const novos = await repo.reservar(quem.map((userId) => ({ userId, chave: ev.chave })))
        if (novos.length === 0) continue
        const destinatarios = novos.map((n) => n.userId)
        if (ehAvisoSeparadoDeVencimento(ev.marco)) {
          const aviso: Aviso = avisoDeVencimento(ev)
          resultado.separados.push({ userIds: destinatarios, aviso })
        } else {
          for (const userId of destinatarios) resultado.resumo.set(userId, [...(resultado.resumo.get(userId) ?? []), linhaDoResumoDeVencimento(ev)])
        }
      }
    } catch (e) {
      // Uma casa com leitura falha não derruba as outras.
      console.error('Falha nos avisos de vencimento de uma casa:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return resultado
}
