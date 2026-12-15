import Link from 'next/link'
import { ROTA_PEDIDOS_DO_MUSE } from '@/lib/muse/rotas'

// No topo de Configurações > Muse: avisa que há pedidos esperando e leva à tela de aceite. Sem pedido, não aparece.
export function AvisoDePedidosDoMuse({ quantidade }: { quantidade: number }) {
  if (quantidade <= 0) return null
  return (
    <Link href={ROTA_PEDIDOS_DO_MUSE} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4">
      <span className="flex flex-col">
        <span className="text-base font-semibold text-zinc-900">{quantidade === 1 ? '1 pedido do Muse aguardando' : `${quantidade} pedidos do Muse aguardando`}</span>
        <span className="text-sm text-zinc-700">Confirmar ou recusar</span>
      </span>
      <span className="shrink-0 text-base font-medium text-lev-destaque">Ver pedidos</span>
    </Link>
  )
}
