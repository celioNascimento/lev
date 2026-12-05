'use client'

import { FormVencimento } from '@/components/FormVencimento'
import { LinhaVencimento } from '@/components/LinhaVencimento'
import { useAlternar } from '@/hooks/useAlternar'
import type { VencimentosDaTela } from '@/lib/veiculos/vencimentos-tela'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
const botaoCheio = 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'

// Vencimentos do veículo (IPVA, licenciamento, seguro e outros): o que vence, quando, e a conta a pagar de cada um.
export function CartaoVencimentos({ veiculoId, vencimentos }: { veiculoId: string; vencimentos: VencimentosDaTela }) {
  const novo = useAlternar()
  const { itens, faltam, atencao } = vencimentos
  return (
    <section aria-label="Vencimentos" className={cartao}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">
          Vencimentos
          {atencao > 0 && <span className="ml-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-normal text-amber-900">{atencao} {atencao === 1 ? 'pede atenção' : 'pedem atenção'}</span>}
        </h2>
        <button type="button" onClick={novo.alternar} aria-expanded={novo.aberto} className={novo.aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : botaoCheio}>
          {novo.aberto ? 'Cancelar' : '+ Novo vencimento'}
        </button>
      </div>
      {novo.aberto && <div className="mt-3"><FormVencimento veiculoId={veiculoId} faltam={faltam} aoSalvar={novo.fechar} /></div>}
      {itens.length === 0 && !novo.aberto ? (
        <p className="mt-2 text-base text-zinc-600">Cadastre o IPVA, o licenciamento e o seguro com a data de vencimento. O Levia avisa aqui quando estiver perto e você decide se cria a conta a pagar.</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-100">
          {itens.map((v) => <LinhaVencimento key={v.id} vencimento={v} />)}
        </ul>
      )}
    </section>
  )
}
