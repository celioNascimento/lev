'use client'

import { useRouter } from 'next/navigation'
import { FormNovoProjeto } from '@/components/FormNovoProjeto'
import { useAlternar } from '@/hooks/useAlternar'

// Botão "+ Novo projeto": o formulário só aparece ao tocar, para não empurrar a lista para baixo.
// Ao criar, abre direto a tela do projeto novo.
export function NovoProjeto({ inicialAberto = false }: { inicialAberto?: boolean }) {
  const router = useRouter()
  const { aberto, alternar } = useAlternar(inicialAberto)
  return (
    <section aria-label="Novo projeto" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Novo projeto</h2>
        <button
          type="button"
          onClick={alternar}
          aria-expanded={aberto}
          className={aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'}
        >
          {aberto ? 'Cancelar' : '+ Novo projeto'}
        </button>
      </div>
      {aberto && (
        <div className="mt-3">
          <p className="mb-4 text-base text-zinc-600">Depois de criar, você lista os itens e diz quanto pretende gastar em cada mês.</p>
          <FormNovoProjeto aoCriar={(id) => router.push(`/projetos/${id}`)} />
        </div>
      )}
    </section>
  )
}
