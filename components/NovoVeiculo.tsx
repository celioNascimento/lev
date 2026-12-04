'use client'

import { useRouter } from 'next/navigation'
import { FormVeiculo } from '@/components/FormVeiculo'
import { useAlternar } from '@/hooks/useAlternar'

// Botão "+ Novo veículo": o formulário só aparece ao tocar, para não empurrar a lista para baixo.
// Ao criar, abre direto a tela do veículo novo.
export function NovoVeiculo({ inicialAberto = false }: { inicialAberto?: boolean }) {
  const router = useRouter()
  const { aberto, alternar } = useAlternar(inicialAberto)
  return (
    <section aria-label="Novo veículo" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Novo veículo</h2>
        <button
          type="button"
          onClick={alternar}
          aria-expanded={aberto}
          className={aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'}
        >
          {aberto ? 'Cancelar' : '+ Novo veículo'}
        </button>
      </div>
      {aberto && (
        <div className="mt-3">
          <p className="mb-4 text-base text-zinc-600">Só o tipo e o apelido são obrigatórios. O resto você completa quando quiser.</p>
          <FormVeiculo aoCriar={(id) => router.push(`/veiculos/${id}`)} />
        </div>
      )}
    </section>
  )
}
