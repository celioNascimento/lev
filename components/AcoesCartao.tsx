'use client'

import { ChartPie, ClipboardCheck, Receipt, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { Folha } from '@/components/Folha'
import { STATUS_FATURA } from '@/components/ResumoCartao'
import { useAlternar } from '@/hooks/useAlternar'
import type { ResumoFatura } from '@/lib/financas/fatura-exata'
import { ROTAS_CONFIG } from '@/lib/configuracoes'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

const tile = 'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-lev-card px-1 py-3 text-sm font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200'

type Props = { contaId: string; mes: string; faturas?: ResumoFatura[] }

// Atalhos da tela do cartão, quatro numa linha logo depois do card: compras do mês, conferência da fatura do mês da tela (em Configurações),
// a lista de faturas (uma folha: escolher uma leva à conferência daquele mês) e gastos por categoria.
export function AcoesCartao({ contaId, mes, faturas = [] }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const conferir = (m: string) => `${ROTAS_CONFIG.conferirFatura}?cartao=${contaId}&mes=${m}`

  return (
    <>
      <nav aria-label="Atalhos do cartão" className="grid grid-cols-4 gap-2">
        <Link href={`/contas/cartao/${contaId}/compras?mes=${mes}`} className={tile}>
          <ShoppingBag aria-hidden size={22} className="text-lev-destaque" />
          Compras
        </Link>
        <Link href={conferir(mes)} className={tile}>
          <ClipboardCheck aria-hidden size={22} className="text-lev-destaque" />
          Conferir
        </Link>
        <button type="button" onClick={abrir} aria-haspopup="dialog" aria-expanded={aberto} className={tile}>
          <Receipt aria-hidden size={22} className="text-lev-destaque" />
          Faturas
        </button>
        <a href="#analise" className={tile}>
          <ChartPie aria-hidden size={22} className="text-lev-destaque" />
          Analisar
        </a>
      </nav>

      {aberto && (
        <Folha titulo="Faturas" fechar={fechar}>
          <p className="mt-1 text-base text-zinc-600">Escolha uma fatura para conferir com o app do cartão.</p>
          {faturas.length === 0 ? (
            <p className="mt-4 text-base text-zinc-600">Ainda não há faturas para mostrar.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {[...faturas].reverse().map((f) => {
                const mesTexto = primeiraMaiuscula(rotuloMes(f.mes))
                return (
                  <li key={f.mes}>
                    <Link href={conferir(f.mes)} onClick={fechar} aria-label={`Conferir a fatura de ${rotuloMes(f.mes)}`} className="flex min-h-16 items-center justify-between gap-3 rounded-xl px-1 py-2 hover:bg-zinc-50">
                      <span className="min-w-0">
                        <span className="block truncate text-base font-medium text-zinc-900">{mesTexto}</span>
                        <span className={`block text-sm ${STATUS_FATURA[f.status].classe.split(' ')[1]}`}>{STATUS_FATURA[f.status].rotulo}</span>
                      </span>
                      <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(f.valor)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Folha>
      )}
    </>
  )
}
