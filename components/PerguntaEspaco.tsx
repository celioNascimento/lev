'use client'

import { Folha } from '@/components/Folha'
import { usePerguntaEspaco } from '@/hooks/usePerguntaEspaco'

// "Em qual espaço?": aparece sozinha quando se cria algo estando em "Tudo". Fica uma vez só, no layout.
export function PerguntaEspaco() {
  const { aberta, responder } = usePerguntaEspaco()
  if (!aberta) return null
  return (
    <Folha titulo="Em qual espaço?" fechar={() => responder(null)}>
      <p className="mt-2 text-base text-zinc-600">Escolha onde guardar. Só vale para este item.</p>
      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={() => responder('meu')} className="min-h-12 rounded-xl bg-zinc-100 px-4 text-left text-base font-medium text-zinc-900">
          Meu <span className="font-normal text-zinc-600">(só você vê)</span>
        </button>
        <button type="button" onClick={() => responder('familia')} className="min-h-12 rounded-xl bg-zinc-100 px-4 text-left text-base font-medium text-zinc-900">
          Família <span className="font-normal text-zinc-600">(vocês dois veem e editam)</span>
        </button>
      </div>
    </Folha>
  )
}
