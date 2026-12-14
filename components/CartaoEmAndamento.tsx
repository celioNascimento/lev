import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { diaMes } from '@/lib/financas/fatura'
import type { CartaoEmAndamento as Dados } from '@/lib/financas/cartao-andamento'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

// No mês atual: um resumo do que está sendo gasto no cartão agora. Essas compras são da próxima fatura e por isso não entram nos números do mês
// (que mostram a fatura que vence nele). A lista das compras mora na tela própria do cartão (aba Cartão > Compras); aqui só o total, as datas e o link.
export function CartaoEmAndamento({ dados }: { dados: Dados }) {
  const nomeDoMes = rotuloMes(dados.mes).split(' de ')[0]
  const ver = dados.quantidade === 1 ? 'Ver a compra no cartão' : `Ver as ${dados.quantidade} compras no cartão`
  return (
    <section aria-label="Cartão em andamento" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Cartão em andamento</h2>
        <p className="shrink-0 text-xl font-medium tabular-nums text-zinc-900">{formatarReais(dados.total)}</p>
      </div>
      <p className="mt-1 text-sm text-zinc-600">
        Fatura de {nomeDoMes}: fecha {diaMes(dados.fecha)} e vence {diaMes(dados.vence)}. Estas compras entram nela, por isso ainda não estão nos números do mês.
      </p>
      {dados.quantidade === 0 ? (
        <p className="mt-3 text-base text-zinc-600">Nenhuma compra nesta fatura ainda.</p>
      ) : (
        <Link href={`/contas/cartao?mes=${dados.mes}`} className="mt-1 flex min-h-11 items-center justify-between gap-3 text-base font-semibold text-lev-destaque">
          <span>{ver}</span>
          <ChevronRight aria-hidden size={20} className="shrink-0" />
        </Link>
      )}
    </section>
  )
}
