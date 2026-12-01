'use client'

import { moverContaAcao, previaMoverContaAcao } from '@/app/contas/acoes'
import { LinhaMoverEspaco, NOME_ESPACO } from '@/components/LinhaMoverEspaco'
import { resumoDaPrevia, type DestinoMover, type RespostaMover } from '@/services/mover-espaco'

type Acao = (e: { contaId: string; destino: DestinoMover }) => Promise<RespostaMover>
export type ContaParaMover = { id: string; nome: string; rotulo: string; espaco: DestinoMover }

// Cada conta e cartão mostra onde está e leva a um "Mover para…" que antes conta o que muda e pede a confirmação.
export function FormEspacosDasContas({ contas, previa = previaMoverContaAcao as Acao, mover = moverContaAcao as Acao }: { contas: ContaParaMover[]; previa?: Acao; mover?: Acao }) {
  if (contas.length === 0) return <p className="text-base text-zinc-600">Nenhuma conta ainda.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {contas.map((c) => (
        <LinhaMoverEspaco
          key={c.id}
          nome={c.nome}
          rotulo={c.rotulo}
          espaco={c.espaco}
          feito={(d) => `Pronto, movida para ${NOME_ESPACO[d]}.`}
          pedirPrevia={async (destino) => {
            const r = await previa({ contaId: c.id, destino })
            return r.ok ? { ok: true, linhas: resumoDaPrevia(r.previa) } : r
          }}
          executar={(destino) => mover({ contaId: c.id, destino })}
        />
      ))}
    </ul>
  )
}
