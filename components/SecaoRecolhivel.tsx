'use client'

import { useId, type ReactNode } from 'react'
import { useAlternar } from '@/hooks/useAlternar'

type Props = { titulo: string; children: ReactNode; inicialAberta?: boolean; rotulo?: string; ancora?: string }

// Card com um botão para recolher o conteúdo e deixar só o título.
export function SecaoRecolhivel({ titulo, children, inicialAberta = true, rotulo, ancora }: Props) {
  const { aberto, alternar } = useAlternar(inicialAberta)
  const id = useId()
  return (
    <section id={ancora} aria-label={rotulo ?? titulo} className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">{titulo}</h2>
        <button
          type="button"
          onClick={alternar}
          aria-expanded={aberto}
          aria-controls={id}
          className="-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque"
        >
          {aberto ? 'Recolher ▴' : 'Mostrar ▾'}
        </button>
      </div>
      <div id={id} hidden={!aberto}>
        {children}
      </div>
    </section>
  )
}
