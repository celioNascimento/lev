'use client'

import { FormAbastecimento } from '@/components/FormAbastecimento'
import { LinhaAbastecimento } from '@/components/LinhaAbastecimento'
import { useAlternar } from '@/hooks/useAlternar'
import { ordenarAbastecimentos } from '@/lib/veiculos/consumo'
import type { CompraLivre } from '@/lib/veiculos/gastos'
import type { Abastecimento } from '@/lib/veiculos/km'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Abastecimentos do veículo: botão para registrar, formulário que abre ao tocar e a lista (mais novo primeiro), com editar e apagar.
export function CartaoAbastecimentos({ veiculoId, abastecimentos, eletrico, hoje, compras = [], inicialAberto = false }: { veiculoId: string; abastecimentos: Abastecimento[]; eletrico: boolean; hoje: string; compras?: CompraLivre[]; inicialAberto?: boolean }) {
  const form = useAlternar(inicialAberto)
  const lista = ordenarAbastecimentos(abastecimentos).reverse()
  return (
    <section aria-label="Abastecimentos" className={cartao}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">{eletrico ? 'Cargas' : 'Abastecimentos'}</h2>
        <button
          type="button"
          onClick={form.alternar}
          aria-expanded={form.aberto}
          className={form.aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'}
        >
          {form.aberto ? 'Cancelar' : eletrico ? '+ Registrar carga' : '+ Registrar abastecimento'}
        </button>
      </div>
      {form.aberto && (
        <div className="mt-3">
          <FormAbastecimento veiculoId={veiculoId} eletrico={eletrico} hoje={hoje} compras={compras} aoSalvar={form.fechar} />
        </div>
      )}
      {lista.length === 0 ? (
        <p className="mt-2 text-base text-zinc-600">Nenhum registro ainda. Com dois abastecimentos de tanque cheio, o Levia mostra quanto o veículo rende.</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-100">
          {lista.map((a) => <LinhaAbastecimento key={a.id} veiculoId={veiculoId} abastecimento={a} eletrico={eletrico} hoje={hoje} />)}
        </ul>
      )}
    </section>
  )
}
