import Link from 'next/link'
import { STATUS_FATURA } from '@/components/ResumoCartao'
import type { StatusFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

export type ResumoFatura = { mes: string; valor: number; status: StatusFatura }
type Props = { faturas: ResumoFatura[]; ativo: string; rota?: string; consulta?: string } // `consulta`: parte da URL que acompanha o mês (ex.: cartao=abc)

// As últimas faturas lado a lado: toque para abrir o mês.
export function FaixaFaturas({ faturas, ativo, rota = '/contas/cartao', consulta }: Props) {
  if (faturas.length === 0) return null
  return (
    <nav id="faturas" aria-label="Faturas" className="-mx-4 scroll-mt-4 overflow-x-auto px-4">
      <ul className="flex gap-3">
        {faturas.map((f) => {
          const atual = f.mes === ativo
          return (
            <li key={f.mes} className="shrink-0">
              <Link
                href={`${rota}?${consulta ? `${consulta}&` : ''}mes=${f.mes}`}
                aria-current={atual ? 'page' : undefined}
                className={`flex min-h-12 min-w-32 flex-col gap-0.5 rounded-2xl px-4 py-3 ring-1 ${atual ? 'bg-lev-azul text-white ring-lev-azul' : 'bg-lev-card text-zinc-900 ring-zinc-200'}`}
              >
                <span className={`text-sm ${atual ? 'text-white/80' : 'text-zinc-600'}`}>{rotuloMes(f.mes).split(' de ')[0]}</span>
                <span className="text-base font-semibold">{formatarReais(f.valor)}</span>
                <span className={`text-sm ${atual ? 'text-white/80' : STATUS_FATURA[f.status].classe.split(' ')[1]}`}>{STATUS_FATURA[f.status].rotulo}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
