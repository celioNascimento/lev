'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { moverContaAcao, previaMoverContaAcao } from '@/app/contas/acoes'
import { botao, Mensagem } from '@/components/camposForm'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { resumoDaPrevia, type DestinoMover, type RespostaMover } from '@/services/mover-espaco'

type Acao = (e: { contaId: string; destino: DestinoMover }) => Promise<RespostaMover>
export type ContaParaMover = { id: string; nome: string; rotulo: string; espaco: DestinoMover }

const NOME_ESPACO: Record<DestinoMover, string> = { meu: 'Meu', familia: 'Família' }

type Etapa = { tipo: 'parado' } | { tipo: 'carregando' } | { tipo: 'confirmar'; linhas: string[] } | { tipo: 'movendo' } | { tipo: 'feito' }

function LinhaConta({ conta, previa, mover }: { conta: ContaParaMover; previa: Acao; mover: Acao }) {
  const router = useRouter()
  const destino: DestinoMover = conta.espaco === 'meu' ? 'familia' : 'meu'
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'parado' })
  const [erro, setErro] = useState<string | null>(null)

  async function pedirPrevia() {
    setErro(null); setEtapa({ tipo: 'carregando' })
    try {
      const r = await comLimite(previa({ contaId: conta.id, destino }))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'confirmar', linhas: resumoDaPrevia(r.previa) })
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  async function confirmar() {
    setErro(null); setEtapa({ tipo: 'movendo' })
    try {
      const r = await comLimite(mover({ contaId: conta.id, destino }))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'feito' })
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  return (
    <li className="py-3">
      <p className="text-base font-medium text-zinc-900">{conta.nome}</p>
      <p className="text-sm text-zinc-600">{conta.rotulo} · está em {NOME_ESPACO[conta.espaco]}</p>
      {etapa.tipo === 'parado' && (
        <button type="button" onClick={() => void pedirPrevia()} className={`mt-2 ${botao}`}>Mover para {NOME_ESPACO[destino]}</button>
      )}
      {etapa.tipo === 'carregando' && <p role="status" className="mt-2 text-base text-zinc-600">Conferindo o que muda…</p>}
      {(etapa.tipo === 'confirmar' || etapa.tipo === 'movendo') && (
        <div className="mt-2 rounded-xl bg-zinc-50 p-3">
          <p className="text-base font-medium text-zinc-900">Ao mover para {NOME_ESPACO[destino]}:</p>
          <ul className="mt-1 list-disc pl-5 text-base text-zinc-700">
            {(etapa.tipo === 'confirmar' ? etapa.linhas : []).map((l) => <li key={l}>{l}</li>)}
          </ul>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={etapa.tipo === 'movendo'} onClick={() => void confirmar()} className={botao}>
              {etapa.tipo === 'movendo' ? 'Movendo…' : 'Confirmar'}
            </button>
            <button type="button" disabled={etapa.tipo === 'movendo'} onClick={() => setEtapa({ tipo: 'parado' })} className="rounded-full px-5 py-3 text-base font-semibold text-zinc-700 ring-1 ring-zinc-300 disabled:opacity-60">Cancelar</button>
          </div>
        </div>
      )}
      {etapa.tipo === 'feito' && <p role="status" className="mt-2 text-base text-lev-verde">Pronto, movida para {NOME_ESPACO[destino]}.</p>}
      <Mensagem erro={erro} salvou={false} />
    </li>
  )
}

// Cada conta e cartão mostra onde está e leva a um "Mover para…" que antes conta o que muda e pede a confirmação.
export function FormEspacosDasContas({ contas, previa = previaMoverContaAcao as Acao, mover = moverContaAcao as Acao }: { contas: ContaParaMover[]; previa?: Acao; mover?: Acao }) {
  if (contas.length === 0) return <p className="text-base text-zinc-600">Nenhuma conta ainda.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {contas.map((c) => <LinhaConta key={c.id} conta={c} previa={previa} mover={mover} />)}
    </ul>
  )
}
