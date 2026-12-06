'use client'

import { Check, House, LayoutGrid, User, type LucideIcon } from 'lucide-react'
import { ESPACOS, ROTULO_ESPACO, type Espaco } from '@/lib/espaco/espaco'
import { useChipEspaco } from '@/hooks/useChipEspaco'

const ICONE: Record<Espaco, LucideIcon> = { tudo: LayoutGrid, meu: User, familia: House }

// O chip do espaço, na barra de cima: só o ícone do espaço atual. Ao tocar, abre a lista com ícone e nome.
// Ao trocar, o nome aparece por uns 2 segundos embaixo do chip e some (sem empurrar a barra).
// Em "Tudo" dá para ver e criar; para alterar ou apagar, escolha Meu ou Família.
export function SeletorEspaco({ inicial }: { inicial: Espaco }) {
  const { espaco, aberto, aviso, raiz, alternar, trocar } = useChipEspaco(inicial)
  const Atual = ICONE[espaco]

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        onClick={alternar}
        aria-haspopup="true"
        aria-expanded={aberto}
        aria-label={`Espaço: ${ROTULO_ESPACO[espaco]}. Trocar`}
        className="flex size-10 items-center justify-center rounded-full bg-lev-aba text-lev-destaque transition-transform active:scale-95"
      >
        <Atual key={espaco} aria-hidden size={20} strokeWidth={1.75} className="lev-icone-troca" />
      </button>

      {aviso && !aberto && (
        <span role="status" className="lev-aviso pointer-events-none absolute right-0 top-full z-20 mt-1 whitespace-nowrap rounded-full bg-lev-destaque px-3 py-1 text-sm font-medium text-lev-fundo shadow-md">
          {ROTULO_ESPACO[espaco]}
        </span>
      )}

      {aberto && (
        <div role="radiogroup" aria-label="Espaço" className="lev-pop absolute right-0 top-full z-30 mt-1 w-44 rounded-xl bg-lev-card p-1 shadow-lg ring-1 ring-zinc-200">
          {ESPACOS.map((e) => {
            const Icone = ICONE[e]
            const ativo = e === espaco
            return (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={ativo}
                onClick={() => trocar(e)}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-base ${ativo ? 'bg-lev-aba font-medium text-lev-destaque' : 'text-zinc-700 hover:bg-zinc-100'}`}
              >
                <Icone aria-hidden size={18} strokeWidth={1.75} />
                {ROTULO_ESPACO[e]}
                {ativo && <Check aria-hidden size={16} className="ml-auto" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
