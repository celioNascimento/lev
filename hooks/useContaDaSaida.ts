'use client'

import { useState } from 'react'
import { criarContaDaSaidaAcao, vincularAoExtratoAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { LancamentoDaConta, RascunhoDaConta } from '@/lib/financas/contas-a-pagar-da-saida'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesContaDaSaida = { criar: typeof criarContaDaSaidaAcao; vincular: typeof vincularAoExtratoAcao }
export const ACOES_CONTA_DA_SAIDA: AcoesContaDaSaida = { criar: criarContaDaSaidaAcao, vincular: vincularAoExtratoAcao }

// "É uma conta a pagar?": criar a conta a partir do lançamento, ou ligá-lo a uma conta que já existe.
// O servidor decide o que acontece (paga, modelo ou "No cartão") a partir do lançamento no banco; aqui só vai o que a pessoa digitou.
export function useContaDaSaida(l: LancamentoDaConta, inicial: RascunhoDaConta, acoes: AcoesContaDaSaida, aoConcluir: () => void) {
  const [campos, setCampos] = useState(inicial)
  const criar = useEnvioSaude<RascunhoDaConta>((c) =>
    acoes.criar({ transacaoId: l.id, nome: c.nome, grupo: c.grupo, sub: c.sub, recorrencia: c.recorrencia, dia: c.dia, mes: c.mes, data: c.data, valorEstimado: c.valor }) as Promise<Resposta>,
  )
  const vincular = useEnvioSaude<{ contaId: string; competencia: string }>((e) => acoes.vincular({ ...e, transacaoId: l.id }) as Promise<Resposta>)
  const mudar = <K extends keyof RascunhoDaConta>(k: K, v: RascunhoDaConta[K]) => setCampos((c) => ({ ...c, [k]: v }))
  return {
    campos,
    mudar,
    enviando: criar.enviando || vincular.enviando,
    erro: criar.erro ?? vincular.erro,
    criar: async () => { if (await criar.enviar(campos)) aoConcluir() },
    vincular: async (contaId: string, competencia: string) => { if (await vincular.enviar({ contaId, competencia })) aoConcluir() },
  }
}
