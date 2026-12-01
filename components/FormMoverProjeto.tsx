'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { moverProjetoAcao, previaMoverProjetoAcao } from '@/app/projetos/acoes'
import { botao, Mensagem } from '@/components/camposForm'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import type { DestinoMover } from '@/services/mover-espaco'
import { destinoDoProjeto, resumoDaPreviaProjeto, type RespostaMoverProjeto } from '@/services/mover-projeto'

type Acao = (e: { projetoId: string; destino: DestinoMover }) => Promise<RespostaMoverProjeto>

const NOME_ESPACO: Record<DestinoMover, string> = { meu: 'Meu', familia: 'Família' }

type Etapa = { tipo: 'parado' } | { tipo: 'carregando' } | { tipo: 'confirmar'; linhas: string[] } | { tipo: 'movendo' } | { tipo: 'feito' }

// "Espaço do projeto", na folha de configurações: mostra onde o projeto está e leva a um "Mover para…" que antes conta o que muda
// (inclusive os gastos reais que se desfazem) e só move depois do Confirmar. Sem os dois espaços, não aparece.
export function FormMoverProjeto({
  projetoId,
  espaco,
  temEspacos,
  gastoTotal,
  previa = previaMoverProjetoAcao as Acao,
  mover = moverProjetoAcao as Acao,
}: {
  projetoId: string
  espaco: DestinoMover
  temEspacos: boolean
  gastoTotal?: number
  previa?: Acao
  mover?: Acao
}) {
  const router = useRouter()
  const destino = destinoDoProjeto(espaco)
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'parado' })
  const [erro, setErro] = useState<string | null>(null)

  if (!temEspacos) return null

  async function pedirPrevia() {
    setErro(null); setEtapa({ tipo: 'carregando' })
    try {
      const r = await comLimite(previa({ projetoId, destino }))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'confirmar', linhas: resumoDaPreviaProjeto(r.previa, gastoTotal) })
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  async function confirmar() {
    setErro(null); setEtapa({ tipo: 'movendo' })
    try {
      const r = await comLimite(mover({ projetoId, destino }))
      if (!r.ok) { setErro(r.erro); setEtapa({ tipo: 'parado' }); return }
      setEtapa({ tipo: 'feito' })
      // Depois de mover, o projeto sai do espaço que está na tela: volta para a lista.
      router.push('/projetos')
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEtapa({ tipo: 'parado' })
    }
  }

  return (
    <section aria-label="Espaço do projeto">
      <h3 className="mb-1 text-lg font-medium text-zinc-900">Espaço do projeto</h3>
      <p className="text-base text-zinc-700">Este projeto está em <span className="font-semibold text-zinc-900">{NOME_ESPACO[espaco]}</span>.</p>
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
      {etapa.tipo === 'feito' && <p role="status" className="mt-2 text-base text-lev-verde">Pronto, movido para {NOME_ESPACO[destino]}.</p>}
      <Mensagem erro={erro} salvou={false} />
    </section>
  )
}
