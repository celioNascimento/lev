'use client'

import { ESPACOS, ROTULO_ESPACO, type Espaco } from '@/lib/espaco/espaco'
import { useEspaco } from '@/hooks/useEspaco'

// Tudo / Meu / Família. Em "Tudo" dá para ver e criar; para alterar ou apagar, escolha Meu ou Família.
export function SeletorEspaco({ inicial }: { inicial: Espaco }) {
  const { espaco, escolher } = useEspaco(inicial)
  return (
    <div role="radiogroup" aria-label="Espaço" className="flex gap-1 rounded-xl bg-zinc-100 p-1">
      {ESPACOS.map((e) => (
        <button
          key={e}
          type="button"
          role="radio"
          aria-checked={espaco === e}
          onClick={() => escolher(e)}
          className={`min-h-10 flex-1 rounded-lg px-2 text-base ${espaco === e ? 'bg-lev-card font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200' : 'text-zinc-600'}`}
        >
          {ROTULO_ESPACO[e]}
        </button>
      ))}
    </div>
  )
}
