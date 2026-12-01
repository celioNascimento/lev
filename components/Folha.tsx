'use client'

import { useId, type ReactNode } from 'react'

type Props = { titulo: string; fechar: () => void; children: ReactNode }

// A folha que sobe de baixo (no computador, uma janela no meio): título, Fechar e o conteúdo.
// Toque no fundo escuro, em Fechar ou a tecla Esc fecha. Serve de base para o menu e para a lista de faturas.
export function Folha({ titulo, fechar, children }: Props) {
  const id = useId()
  return (
    <div
      className="fixed inset-0 z-30 flex items-end bg-black/40 sm:items-center sm:justify-center"
      onClick={(e) => e.target === e.currentTarget && fechar()}
      onKeyDown={(e) => e.key === 'Escape' && fechar()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={id} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-900 sm:max-w-md sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="text-xl font-medium text-zinc-900">
            {titulo}
          </h2>
          <button type="button" onClick={fechar} autoFocus className="-mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
            Fechar
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
