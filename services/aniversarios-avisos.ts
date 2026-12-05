import { montarAvisosDeAniversarios, type CasaParaAvisar } from '@/lib/familia/aviso-aniversarios'
import type { Avisar } from './quadro-avisos'

// Lê (com o cliente de serviço, no cron) as casas de família com as datas de cada pessoa. Nada daqui vai para o navegador.
export interface AniversariosAvisosRepo {
  casas(): Promise<CasaParaAvisar[]>
}

export type RelatorioDeAniversarios = { casas: number; avisos: number }

// Roda 1x por dia. Aviso nunca quebra nada: o `avisar` já engole falha de envio e vira "sem aviso" quando as chaves VAPID não existem.
// Só conta o que SERIA avisado; quem de fato recebe depende de ter ligado o aviso no próprio celular.
export async function enviarAvisosDeAniversarios(repo: AniversariosAvisosRepo, avisar: Avisar, hoje: string): Promise<RelatorioDeAniversarios> {
  const casas = await repo.casas()
  const avisos = montarAvisosDeAniversarios(casas, hoje)
  for (const a of avisos) await avisar(a.userIds, a.aviso)
  return { casas: casas.length, avisos: avisos.length }
}
