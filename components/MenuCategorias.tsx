'use client'

import { Check, Menu } from 'lucide-react'
import Link from 'next/link'
import { useId } from 'react'
import { useAlternar } from '@/hooks/useAlternar'
import { formatarReais } from '@/lib/financas/formatar'

type Props = {
  grupos: { grupo: string; total: number }[]
  ativo: string | null
  // Endereço da tela com o mês já escolhido (ex.: /contas/cartao?mes=2026-11). Tem de ser texto: componente de
  // cliente não recebe funções do servidor.
  base: string
}

// Botão de hambúrguer que abre a lista de categorias do mês; tocar numa filtra as compras.
export function MenuCategorias({ grupos, ativo, base }: Props) {
  const href = (g: string | null) => `${base}${g ? `&grupo=${encodeURIComponent(g)}` : ''}`
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()
  const linha = (selecionada: boolean) =>
    `flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 text-base ${selecionada ? 'bg-lev-azul/10 font-semibold text-lev-destaque' : 'text-zinc-900'}`

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Categorias"
        aria-haspopup="dialog"
        className="-my-2 -mr-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-lev-destaque"
      >
        <Menu aria-hidden size={24} />
      </button>

      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id={titulo} className="text-xl font-medium text-zinc-900">
                Categorias do mês
              </h2>
              <button type="button" onClick={fechar} className="-mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
                Fechar
              </button>
            </div>
            <ul className="mt-3 flex flex-col gap-1">
              <li>
                <Link href={href(null)} onClick={fechar} aria-current={ativo === null ? 'true' : undefined} className={linha(ativo === null)}>
                  <span>Todas as compras</span>
                  {ativo === null && <Check aria-hidden size={18} />}
                </Link>
              </li>
              {grupos.map((g) => (
                <li key={g.grupo}>
                  <Link href={href(g.grupo)} onClick={fechar} aria-current={ativo === g.grupo ? 'true' : undefined} className={linha(ativo === g.grupo)}>
                    <span>{g.grupo}</span>
                    <span className="flex items-center gap-2 whitespace-nowrap text-sm tabular-nums text-zinc-600">
                      {formatarReais(g.total)}
                      {ativo === g.grupo && <Check aria-hidden size={18} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
