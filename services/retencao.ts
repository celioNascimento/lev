import { PRAZOS_DE_RETENCAO, validarPrazos, type PrazosDeRetencao, type ResultadoDeRetencao } from '@/lib/privacidade/retencao'

// Retenção automática (LGPD, PR 6): chama a função do banco com os prazos do código. `apagar = false` só conta.

export interface RetencaoRepo {
  executar(prazos: PrazosDeRetencao, apagar: boolean): Promise<ResultadoDeRetencao>
}

export async function executarRetencao(repo: RetencaoRepo, apagar: boolean, prazos: PrazosDeRetencao = PRAZOS_DE_RETENCAO): Promise<ResultadoDeRetencao> {
  const erro = validarPrazos(prazos)
  if (erro) throw new Error(erro)
  return repo.executar(prazos, apagar)
}
