import { CreditCard } from 'lucide-react'
import type { ReactNode } from 'react'
import { valorDaFatura } from '@/lib/financas/cartao-fatura'
import { diaMes } from '@/lib/financas/fatura'
import type { ConferenciaFatura, StatusFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

export type LimiteCartao = { limite: number; usado: number; disponivel: number }

export const STATUS_FATURA: Record<StatusFatura, { rotulo: string; classe: string }> = {
  aberta: { rotulo: 'Aberta', classe: 'bg-lev-azul/10 text-lev-azul' },
  fechada: { rotulo: 'Fechada', classe: 'bg-amber-100 text-amber-900' },
  paga: { rotulo: 'Paga', classe: 'bg-emerald-100 text-emerald-900' },
}

type Props = {
  nome: string
  conferencia: ConferenciaFatura
  limite: LimiteCartao | null
  banco?: number | null
  // Ao lado do status (a tela do cartão põe aqui o "Registrar pagamento"). Pode ocupar a linha toda.
  acao?: ReactNode
}

// O resumo de um cartão: nome, limite em três números e barra de uso, fecha/vence, fatura do mês e o status.
// Serve para a lista e para a tela do cartão.
export function ResumoCartao({ nome, conferencia: c, limite, banco = null, acao }: Props) {
  const mes = rotuloMes(c.mes).split(' de ')[0]
  const status = STATUS_FATURA[c.status]
  const percentual = limite ? Math.min(100, Math.max(0, Math.round((limite.usado / limite.limite) * 100))) : 0
  const { valor: valorFatura, origem, diferenca } = valorDaFatura(c, banco)
  const confere = diferenca !== null && Math.abs(diferenca) < 0.005

  return (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lev-azul/10 text-lev-azul">
          <CreditCard size={22} />
        </span>
        <h2 className="min-w-0 truncate text-xl font-medium text-zinc-900">{nome}</h2>
      </div>

      {limite && (
        <>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-base">
            <div>
              <dt className="text-sm text-zinc-600">Limite</dt>
              <dd className="font-semibold tabular-nums text-zinc-900">{formatarReais(limite.limite)}</dd>
            </div>
            <div className="text-center">
              <dt className="text-sm text-zinc-600">Em aberto</dt>
              <dd className="font-semibold tabular-nums text-zinc-900">{formatarReais(limite.usado)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-sm text-zinc-600">Disponível</dt>
              <dd className="font-semibold tabular-nums text-lev-verde">{formatarReais(limite.disponivel)}</dd>
            </div>
          </dl>
          <div role="img" aria-label={`${percentual}% do limite usado`} className="mt-3 flex h-2.5 items-center overflow-hidden rounded-full bg-zinc-100">
            <div className="h-2.5 rounded-full bg-lev-azul" style={{ width: `${percentual}%` }} />
          </div>
          <p className="mt-1 text-right text-sm text-zinc-600">{percentual}% do limite</p>
        </>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-4 text-base">
        <div>
          <dt className="text-sm text-zinc-600">Fecha em</dt>
          <dd className="font-semibold text-zinc-900">{diaMes(c.fechamento)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-sm text-zinc-600">Vence em</dt>
          <dd className="font-semibold text-zinc-900">{diaMes(c.vencimento)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-4">
        <span className="text-base text-zinc-700">Fatura de {mes}</span>
        <span className="text-2xl font-medium tabular-nums text-zinc-900">{formatarReais(valorFatura)}</span>
      </div>
      <p className="mt-1 text-sm text-zinc-600">
        {origem === 'app' ? 'Total digitado do app do cartão.' : origem === 'banco' ? `Valor informado pelo banco. O Lev leu ${formatarReais(c.soma)} em compras.` : 'Soma das compras que o Lev leu. Digite o total do app para conferir.'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${status.classe}`}>{status.rotulo}</span>
        {diferenca !== null && (
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${confere ? 'bg-emerald-100 text-emerald-900' : 'bg-red-50 text-lev-vermelho'}`}>
            {confere ? 'Confere com as compras' : diferenca > 0 ? `Faltam ${formatarReais(diferenca)} no Lev` : `Sobram ${formatarReais(-diferenca)} no Lev`}
          </span>
        )}
        {acao}
      </div>
    </>
  )
}
