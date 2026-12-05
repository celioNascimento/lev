'use client'

import { FormNome } from '@/components/FormNome'

// O pedido do primeiro acesso: cobre a tela até a pessoa dizer o nome. Não tem Fechar nem some com Esc ou toque no fundo.
export function PedirNome() {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50 sm:items-center sm:justify-center">
      <div role="dialog" aria-modal="true" aria-labelledby="pedir-nome-titulo" className="w-full rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-900 sm:max-w-md sm:rounded-3xl">
        <h2 id="pedir-nome-titulo" className="text-xl font-medium">
          Antes de começar
        </h2>
        <p className="mb-4 mt-1 text-base text-zinc-600">Vamos nos conhecer: o Levia precisa do seu nome para mostrar o que é de cada pessoa da casa.</p>
        <FormNome nomeAtual={null} rotuloBotao="Continuar" />
      </div>
    </div>
  )
}
