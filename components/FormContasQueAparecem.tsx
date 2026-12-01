'use client'

import { useContasOcultas } from '@/hooks/useContasOcultas'

export type ContaParaEscolher = { id: string; nome: string; rotulo: string }

// Uma chave (ligada/desligada) para cada conta: ligada = aparece na lista do card Contas. A escolha fica neste aparelho.
export function FormContasQueAparecem({ contas }: { contas: ContaParaEscolher[] }) {
  const { pronto, ocultas, alternar, mostrarTodas } = useContasOcultas()
  return (
    <div>
      <ul className="divide-y divide-zinc-100">
        {contas.map((c) => {
          const aparece = !ocultas.includes(c.id)
          return (
            <li key={c.id}>
              <button
                type="button"
                role="switch"
                aria-checked={aparece}
                aria-label={c.nome}
                disabled={!pronto}
                onClick={() => alternar(c.id)}
                className="flex min-h-16 w-full items-center gap-3 py-2 text-left disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base text-zinc-900">{c.nome}</span>
                  <span className="block text-sm text-zinc-600">{c.rotulo}</span>
                </span>
                <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${aparece ? 'bg-lev-destaque' : 'bg-zinc-300'}`}>
                  <span className={`size-6 rounded-full bg-lev-card shadow transition-transform ${aparece ? 'translate-x-5' : ''}`} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {pronto && ocultas.length > 0 && (
        <button type="button" onClick={mostrarTodas} className="mt-3 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
          Mostrar todas
        </button>
      )}
    </div>
  )
}
