'use client'

import { Plus } from 'lucide-react'
import { useId } from 'react'
import { FormNovoItem } from '@/components/FormNovoItem'
import { useAlternar } from '@/hooks/useAlternar'
import { useForaDaTela } from '@/hooks/useForaDaTela'

type Props = { projetoId: string; criar?: Parameters<typeof FormNovoItem>[0]['criar'] }

// Botão "+ Adicionar item" acima dos itens. Ao rolar a tela e o botão sair de vista, vira um botão redondo
// no canto de baixo, à direita. Os dois abrem o mesmo formulário, numa janela por cima da tela.
export function AdicionarItem({ projetoId, criar }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const { ref, fora } = useForaDaTela<HTMLButtonElement>()
  const titulo = useId()
  return (
    <>
      <button ref={ref} type="button" onClick={abrir} className="min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white">
        + Adicionar item
      </button>

      {fora && !aberto && (
        <button
          type="button"
          onClick={abrir}
          aria-label="Adicionar item"
          className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-5 z-10 flex size-14 items-center justify-center rounded-full bg-lev-azul text-white shadow-lg"
        >
          <Plus aria-hidden size={26} />
        </button>
      )}

      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">Novo item do orçamento</h2>
            <p className="mb-4 mt-1 text-base text-zinc-600">Depois de criar, diga quanto pretende gastar nele em cada mês.</p>
            <FormNovoItem projetoId={projetoId} criar={criar} aoCriar={fechar} />
            <button type="button" onClick={fechar} className="mt-2 min-h-12 w-full rounded-full px-5 py-3 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul">Cancelar</button>
          </div>
        </div>
      )}
    </>
  )
}
