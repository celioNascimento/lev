'use client'

import { ACOES_DOS_PEDIDOS, usePedidosDoMuse, type AcoesDosPedidos } from '@/hooks/usePedidosDoMuse'
import type { PedidoNaTela } from '@/lib/muse/pedidos-dono'

type Props = { pedidos: PedidoNaTela[]; acoes?: AcoesDosPedidos } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'

// Pedidos que o Muse mandou e esperam a sua decisão. O Muse só propõe: nada entra na agenda sem você tocar em Confirmar.
export function PedidosDoMuse({ pedidos, acoes = ACOES_DOS_PEDIDOS }: Props) {
  const f = usePedidosDoMuse(acoes)

  return (
    <section aria-label="Pedidos do Muse" className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-zinc-900">Pedidos do Muse</h2>
      <p className="text-sm text-zinc-600">O Muse só propõe. Nada entra na agenda, nem vira conta a pagar ou gasto, sem você confirmar. Cada pedido vale por 24 horas.</p>
      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}
      {pedidos.length === 0 ? (
        <p className="text-sm text-zinc-600">Nenhum pedido aguardando.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pedidos.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-2xl bg-amber-50 p-4">
              <span className="text-sm font-medium text-zinc-700">
                {p.rotulo} · {p.validade}
              </span>
              <span className="break-words text-base font-semibold text-zinc-900">{p.titulo}</span>
              {p.quando && <span className="text-base text-zinc-800">{p.quando}</span>}
              {p.local && <span className="break-words text-base text-zinc-800">{p.local}</span>}
              {p.detalhe && <span className="break-words text-base text-zinc-800">{p.detalhe}</span>}
              {p.alerta && (
                <p role="status" className="rounded-xl bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900">
                  {p.alerta}
                </p>
              )}
              {p.aviso && <p className="text-sm text-zinc-700">{p.aviso}</p>}
              <div className="flex flex-wrap gap-2">
                {p.podeConfirmar && (
                  <button type="button" disabled={f.ocupado !== null} onClick={() => void f.confirmar(p.id)} aria-label={`Confirmar: ${p.titulo}`} className={`${classeBotao} bg-lev-azul text-white`}>
                    {f.ocupado === p.id ? 'Aguarde…' : 'Confirmar'}
                  </button>
                )}
                <button type="button" disabled={f.ocupado !== null} onClick={() => void f.recusar(p.id)} aria-label={`Recusar: ${p.titulo}`} className={`${classeBotao} border border-zinc-300 text-zinc-900`}>
                  Recusar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
