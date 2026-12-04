'use client'

import { apagarLeituraKmAcao } from '@/app/veiculos/acoes'
import { useApagarRegistro } from '@/hooks/useApagarRegistro'
import { dataBR, formatarKm } from '@/lib/veiculos/formatar'
import type { Leitura } from '@/lib/veiculos/km'

type Resposta = { ok: true } | { ok: false; erro: string }

// Uma leitura de km digitada, com Apagar (pede confirmação). Para corrigir um km errado: apague e digite de novo.
export function LinhaLeituraKm({ veiculoId, leitura: l, apagar = apagarLeituraKmAcao }: { veiculoId: string; leitura: Leitura; apagar?: (e: { veiculoId: string; id: string }) => Promise<Resposta> }) {
  const ap = useApagarRegistro(() => apagar({ veiculoId, id: l.id }))
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-base text-zinc-900">{dataBR(l.data)}</span>
        <span className="whitespace-nowrap text-base tabular-nums text-zinc-900">{formatarKm(l.km)}</span>
      </div>
      {ap.confirmando ? (
        <div className="mt-1 flex flex-wrap items-center gap-1 rounded-xl bg-red-50 p-2">
          <span className="px-1 text-base text-red-900">Apagar esta leitura?</span>
          <button type="button" disabled={ap.enviando} onClick={ap.apagar} className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60">
            {ap.enviando ? 'Apagando…' : 'Sim, apagar'}
          </button>
          <button type="button" disabled={ap.enviando} onClick={ap.cancelar} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não</button>
        </div>
      ) : (
        <button type="button" onClick={ap.pedir} className="min-h-11 rounded-full text-base text-lev-vermelho">Apagar</button>
      )}
      {ap.erro && <p role="alert" className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{ap.erro}</p>}
    </li>
  )
}
