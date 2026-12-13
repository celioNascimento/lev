import { avisoDoBalanco, chaveDoBalanco } from '@/lib/analises/balanco'
import type { Analise } from '@/lib/analises/analise'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { AvisoSeparado, CasaParaAvisar } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Balanço da semana no celular (docs/passagem-analises.md). Sem banco e sem rede aqui: tudo entra por interface, para testar.
// Quem recebe: os ADULTOS da casa de família que têm o aviso ligado no celular e mantêm ligada a chave "Resumo da manhã" (sem linha guardada = ligado).
// Filho e tablet nunca. O valor em reais só aparece para quem mantém ligado "Mostrar valores". Um aviso por pessoa e por domingo.

export interface AvisosBalancoRepo {
  // Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas).
  casas(): Promise<CasaParaAvisar[]>
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // A análise de UMA pessoa numa casa (a agenda é a que ela enxerga). Se falhar, só ela fica sem balanço.
  analise(casaId: string, userId: string, hoje: string): Promise<Analise>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (é isso que garante "um balanço por pessoa e por domingo").
  reservar(envios: Envio[]): Promise<Envio[]>
}

export type ResultadoDoBalanco = { avisos: AvisoSeparado[]; casas: number }

const prefDe = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => prefs.get(userId) ?? PREFERENCIAS_PADRAO

export async function montarBalancoSemanal(repo: AvisosBalancoRepo, hoje: string): Promise<ResultadoDoBalanco> {
  const avisos: AvisoSeparado[] = []
  const casas = await repo.casas()
  if (casas.length === 0) return { avisos, casas: 0 }
  const prefs = await repo.preferencias()
  for (const casa of casas) {
    for (const userId of casa.adultos.filter((u) => prefDe(prefs, u).resumo)) {
      try {
        // Lê primeiro e reserva depois: se a leitura falhar, nada fica marcado como enviado e uma nova chamada ainda pode avisar.
        const analise = await repo.analise(casa.casaId, userId, hoje)
        const novos = await repo.reservar([{ userId, chave: chaveDoBalanco(hoje) }])
        if (novos.length === 0) continue
        avisos.push({ userIds: [userId], aviso: avisoDoBalanco(analise, prefDe(prefs, userId).valores) })
      } catch (e) {
        // Uma pessoa com leitura falha não derruba as outras.
        console.error('Falha no balanço da semana de uma pessoa:', e instanceof Error ? e.message : 'erro desconhecido')
      }
    }
  }
  return { avisos, casas: casas.length }
}
