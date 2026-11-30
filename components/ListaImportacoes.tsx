'use client'

import { desfazerImportacaoAcao } from '@/app/contas/importar/acoes'
import { useDesfazerImportacao } from '@/hooks/useDesfazerImportacao'
import { formatarDia } from '@/lib/financas/formatar'
import { diaLocal } from '@/lib/financas/classificar'
import type { LoteFeito, Resposta } from '@/services/importacao'

type Props = { lotes: LoteFeito[]; desfazer?: (id: string) => Promise<Resposta<null>> }

// Importações já feitas. "Desfazer" apaga só o que aquele arquivo trouxe; o que veio do banco não é tocado.
export function ListaImportacoes({ lotes, desfazer = (id) => desfazerImportacaoAcao(id) }: Props) {
  const { pedindo, pedir, apagando, erro, apagar } = useDesfazerImportacao(desfazer)
  if (lotes.length === 0) return <p className="text-base text-zinc-600">Nenhuma importação feita ainda.</p>
  return (
    <>
      {erro && <p role="alert" className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      <ul className="divide-y divide-zinc-200">
        {lotes.map((l) => (
          <li key={l.id} className="flex flex-col gap-2 py-3">
            <div>
              <p className="break-all text-base font-medium text-zinc-900">{l.arquivo}</p>
              <p className="text-base text-zinc-600">{l.quantidade} lançamentos · {l.contaNome} · {formatarDia(diaLocal(l.criadaEm))}</p>
            </div>
            {pedindo === l.id ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base text-zinc-800">Apagar os {l.quantidade} lançamentos deste arquivo?</p>
                <button type="button" disabled={apagando === l.id} onClick={() => void apagar(l.id)} className="min-h-11 rounded-full bg-red-700 px-4 text-base font-semibold text-white disabled:opacity-60">
                  {apagando === l.id ? 'Apagando…' : 'Sim, apagar'}
                </button>
                <button type="button" onClick={() => pedir(null)} className="min-h-11 rounded-full border border-zinc-300 px-4 text-base text-zinc-800">Não</button>
              </div>
            ) : (
              <button type="button" onClick={() => pedir(l.id)} className="min-h-11 self-start rounded-full border border-zinc-300 px-4 text-base text-zinc-800">Desfazer</button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
