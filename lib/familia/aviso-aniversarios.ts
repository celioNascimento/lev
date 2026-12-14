// Aviso no celular dos aniversários da família. Só regras puras: recebe as casas já lidas e devolve quem avisar e com que texto.
// O texto não leva idade nem nenhum dado financeiro (aparece na tela bloqueada). Decisões de 04/12:
//  - no dia: todos da casa, menos o aniversariante (filho só recebe se ligou o aviso no próprio celular: sem assinatura, nada chega);
//  - 7 dias antes: só adultos, com o lembrete do presente;
//  - aniversário de casamento: só adultos, no dia, nos 7 dias antes e aos 14 e 30 dias.

import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { avisarCasamento, avisoDoAniversario, diasAte, proximaOcorrencia, type DataDaFamilia } from '@/lib/familia/datas'

export type PessoaDaCasa = { userId: string; nome: string | null; papel: 'adulto' | 'filho' | 'quadro'; data: DataDaFamilia | null }
export type CasaParaAvisar = { casaId: string; pessoas: readonly PessoaDaCasa[]; casamento: DataDaFamilia | null }
export type AvisoParaGrupo = { userIds: string[]; aviso: Aviso }

export const TITULO_DO_AVISO_DE_ANIVERSARIO = 'Aniversário'
export const URL_DO_AVISO_DE_ANIVERSARIO = '/'

const nomeOuGenerico = (n: string | null) => n?.trim() || 'Alguém da família'

export function montarAvisosDeAniversarios(casas: readonly CasaParaAvisar[], hoje: string): AvisoParaGrupo[] {
  const avisos: AvisoParaGrupo[] = []
  for (const casa of casas) {
    const adultos = casa.pessoas.filter((p) => p.papel === 'adulto').map((p) => p.userId)
    const todos = casa.pessoas.filter((p) => p.papel !== 'quadro').map((p) => p.userId)
    for (const p of casa.pessoas) {
      if (!p.data || p.papel === 'quadro') continue
      const faltam = diasAte(p.data, hoje)
      const dia = proximaOcorrencia(p.data, hoje)
      const nome = nomeOuGenerico(p.nome)
      const noDia = avisoDoAniversario(faltam, 'filho') === 'no_dia'
      const grupo = (noDia ? todos : adultos).filter((id) => id !== p.userId)
      const presente = avisoDoAniversario(faltam, 'adulto') === 'presente'
      if (!noDia && !presente) continue
      if (grupo.length === 0) continue
      avisos.push({
        userIds: grupo,
        aviso: {
          titulo: TITULO_DO_AVISO_DE_ANIVERSARIO,
          corpo: noDia ? `Hoje é aniversário de ${nome}.` : faltam === 1 ? `Amanhã é aniversário de ${nome}. Que tal pensar no presente?` : `Faltam ${faltam} dias para o aniversário de ${nome}. Que tal pensar no presente?`,
          url: URL_DO_AVISO_DE_ANIVERSARIO,
          tag: `aniversario:${p.userId}:${dia}`,
        },
      })
    }
    if (casa.casamento && adultos.length > 0) {
      const faltam = diasAte(casa.casamento, hoje)
      if (avisarCasamento(faltam)) {
        avisos.push({
          userIds: adultos,
          aviso: {
            titulo: TITULO_DO_AVISO_DE_ANIVERSARIO,
            corpo: faltam === 0 ? 'Hoje é o aniversário de casamento.' : faltam === 1 ? 'Amanhã é o aniversário de casamento.' : `Faltam ${faltam} dias para o aniversário de casamento.`,
            url: URL_DO_AVISO_DE_ANIVERSARIO,
            tag: `aniversario:casamento:${casa.casaId}:${proximaOcorrencia(casa.casamento, hoje)}`,
          },
        })
      }
    }
  }
  return avisos
}
