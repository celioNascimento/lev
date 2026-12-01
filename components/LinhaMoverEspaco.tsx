'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { botao, Mensagem } from '@/components/camposForm'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import type { DestinoMover } from '@/services/mover-espaco'

export const NOME_ESPACO: Record<DestinoMover, string> = { meu: 'Meu', familia: 'Família' }

export type PreviaDaLinha = { ok: true; linhas: string[] } | { ok: false; erro: string }
export type ExecucaoDaLinha = { ok: true } | { ok: false; erro: string }

type Etapa = { tipo: 'parado' } | { tipo: 'carregando' } | { tipo: 'confirmar'; linhas: string[] } | { tipo: 'movendo' } | { tipo: 'feito' }

// Uma linha de "onde está + Mover para…": conta, cartão ou investimento. Sempre conta o que muda antes e só move no Confirmar.
export function LinhaMoverEspaco({
  nome,
  rotulo,
  espaco,
  feito,
  pedirPrevia,
  executar,
}: {
  nome: string
  rotulo: string
  espaco: DestinoMover
  // O que aparece depois de mover, já com o destino: ex.: "Pronto, movida para Meu."
  feito: (destino: DestinoMover) => string
  pedirPrevia: (destino: DestinoMover) => Promise<PreviaDaLinha>
  executar: (destino: DestinoMover) => Promise<ExecucaoDaLinha>
}) {
  const router = useRouter()
  const destino: DestinoMover = espaco === 'meu' ? 'familia' : 'meu'
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'parado' })
  const [erro, setErro] = useState<string | null>(null)

  async function verPrevia() {
    setErro(null); setEtapa({ tipo: 'carregando' })
    try {
      const r = await comLimite(pedirPrevia(destino))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'confirmar', linhas: r.linhas })
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  async function confirmar() {
    setErro(null); setEtapa({ tipo: 'movendo' })
    try {
      const r = await comLimite(executar(destino))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'feito' })
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  return (
    <li className="py-3">
      <p className="text-base font-medium text-zinc-900">{nome}</p>
      <p className="text-sm text-zinc-600">{rotulo} · está em {NOME_ESPACO[espaco]}</p>
      {etapa.tipo === 'parado' && (
        <button type="button" onClick={() => void verPrevia()} className={`mt-2 ${botao}`}>Mover para {NOME_ESPACO[destino]}</button>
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
      {etapa.tipo === 'feito' && <p role="status" className="mt-2 text-base text-lev-verde">{feito(destino)}</p>}
      <Mensagem erro={erro} salvou={false} />
    </li>
  )
}
