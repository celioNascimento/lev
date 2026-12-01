'use client'

import { moverInvestimentoAcao, previaMoverInvestimentoAcao } from '@/app/contas/acoes'
import { LinhaMoverEspaco, NOME_ESPACO } from '@/components/LinhaMoverEspaco'
import type { DestinoMover } from '@/services/mover-espaco'
import { resumoDaPreviaInvestimento, type RespostaMoverInvestimento } from '@/services/mover-investimento'

type Acao = (e: { investimentoId: string; destino: DestinoMover }) => Promise<RespostaMoverInvestimento>
export type InvestimentoParaMover = { id: string; nome: string; rotulo: string; espaco: DestinoMover }

// Cada aplicação mostra onde está e leva a um "Mover para…". O histórico e a categoria dela vão junto.
export function FormEspacosDosInvestimentos({ investimentos, previa = previaMoverInvestimentoAcao as Acao, mover = moverInvestimentoAcao as Acao }: { investimentos: InvestimentoParaMover[]; previa?: Acao; mover?: Acao }) {
  if (investimentos.length === 0) return <p className="text-base text-zinc-600">Nenhum investimento ainda.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {investimentos.map((i) => (
        <LinhaMoverEspaco
          key={i.id}
          nome={i.nome}
          rotulo={i.rotulo}
          espaco={i.espaco}
          feito={(d) => `Pronto, movido para ${NOME_ESPACO[d]}.`}
          pedirPrevia={async (destino) => {
            const r = await previa({ investimentoId: i.id, destino })
            return r.ok ? { ok: true, linhas: resumoDaPreviaInvestimento(r.previa) } : r
          }}
          executar={(destino) => mover({ investimentoId: i.id, destino })}
        />
      ))}
    </ul>
  )
}
