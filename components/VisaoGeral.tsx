'use client'

import Link from 'next/link'
import { NomeBanco } from '@/components/NomeBanco'
import { useAlternar } from '@/hooks/useAlternar'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import { diaMes } from '@/lib/financas/fatura'
import { formatarAtualizacao, formatarReais } from '@/lib/financas/formatar'
import type { Cartao, ContaCorrente } from '@/services/financas-repo'

type Props = { contas: ContaCorrente[]; cartoes: Cartao[]; caixa: ResumoCaixa; mes: string; hoje: string; vencimento?: string }

const bloco = 'flex min-h-20 flex-col justify-center rounded-2xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-zinc-200'

// Visão geral do mês em quatro blocos: saldo das contas, fatura do cartão, o que entrou e o que saiu da conta.
export function VisaoGeral({ contas, cartoes, caixa, mes, hoje, vencimento }: Props) {
  const { aberto, alternar } = useAlternar()
  const saldo = contas.reduce((s, c) => s + c.saldo, 0)
  const atualizadaEm = contas.filter((c) => !c.manual).map((c) => c.atualizadaEm).sort().at(-1)
  const notaFatura = caixa.faturaPaga ? 'Paga neste mês' : vencimento ? `Vence ${diaMes(vencimento)}` : 'Ver compras'

  if (contas.length === 0 && cartoes.length === 0) return null

  return (
    <section aria-label="Visão geral" className="flex flex-col gap-3">
      <h2 className="text-xl font-medium text-zinc-900">Visão geral</h2>
      <div className="grid grid-cols-2 gap-3">
        {contas.length > 0 && (
          <button type="button" onClick={alternar} aria-expanded={aberto} className={bloco}>
            <span className="block text-sm text-zinc-600">Saldo nas contas</span>
            <span className={`block text-xl font-semibold tabular-nums ${saldo < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(saldo)}</span>
            <span className="block text-sm font-semibold text-lev-azul">{aberto ? 'Esconder contas ▴' : 'Ver por conta ▾'}</span>
          </button>
        )}
        {cartoes.length > 0 && (
          <Link href={`/contas/cartao?mes=${mes}`} className={bloco}>
            <span className="block text-sm text-zinc-600">Fatura do cartão</span>
            <span className="block text-xl font-semibold tabular-nums text-zinc-900">{formatarReais(caixa.fatura)}</span>
            <span className="block text-sm font-semibold text-lev-azul">{notaFatura} ›</span>
          </Link>
        )}
        <div className={bloco}>
          <span className="block text-sm text-zinc-600">Entrou</span>
          <span className="block text-xl font-semibold tabular-nums text-lev-verde">{formatarReais(caixa.entrou)}</span>
        </div>
        <div className={bloco}>
          <span className="block text-sm text-zinc-600">Saiu da conta</span>
          <span className="block text-xl font-semibold tabular-nums text-zinc-900">{formatarReais(caixa.saiu)}</span>
        </div>
      </div>

      {aberto && contas.length > 0 && (
        <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-zinc-200">
          <ul className="flex flex-col divide-y divide-zinc-100">
            {contas.map((c) => (
              <li key={c.id} className="flex items-center gap-1">
                <Link href={`/contas/extrato?conta=${c.id}&mes=${mes}`} className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 py-2">
                  <span className="min-w-0 text-base text-zinc-900">
                    {c.nome}
                    {c.finalNumero && <span className="text-sm text-zinc-500"> final {c.finalNumero}</span>}
                    <span className="block text-sm font-semibold text-lev-azul">Ver extrato ›</span>
                  </span>
                  <span className={`whitespace-nowrap text-base font-semibold tabular-nums ${c.saldo < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(c.saldo)}</span>
                </Link>
                <NomeBanco nome={c.nome} original={c.nomeOriginal ?? c.nome} />
              </li>
            ))}
          </ul>
          {atualizadaEm && <p className="mt-2 text-sm text-zinc-600">Saldo atualizado {formatarAtualizacao(atualizadaEm, hoje)}. O banco envia uma vez por dia.</p>}
        </div>
      )}
    </section>
  )
}
