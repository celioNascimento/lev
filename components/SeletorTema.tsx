'use client'

import { useTema } from '@/hooks/useTema'
import { TEMAS } from '@/lib/tema'

// Três botões: Automático (segue o aparelho), Claro e Escuro. O escolhido fica marcado.
export function SeletorTema() {
  const { tema, escolher } = useTema()
  return (
    <div role="radiogroup" aria-label="Tema" className="flex gap-1 rounded-xl bg-zinc-100 p-1">
      {TEMAS.map((t) => (
        <button
          key={t.valor}
          type="button"
          role="radio"
          aria-checked={tema === t.valor}
          onClick={() => escolher(t.valor)}
          className={`min-h-10 flex-1 rounded-lg px-2 text-base ${tema === t.valor ? 'bg-lev-card font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200' : 'text-zinc-600'}`}
        >
          {t.rotulo}
        </button>
      ))}
    </div>
  )
}
