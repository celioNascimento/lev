'use client'

import { ChartPie, ClipboardCheck, Receipt, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

const tile = 'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-lev-card px-1 py-3 text-sm font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200'

// Atalhos da tela do cartão, quatro numa linha logo depois do card: compras do mês, conferência com o app (em Configurações),
// faixa de faturas e gastos por categoria.
export function AcoesCartao({ contaId, mes }: { contaId: string; mes: string }) {
  return (
    <nav aria-label="Atalhos do cartão" className="grid grid-cols-4 gap-2">
      <a href="#compras" className={tile}>
        <ShoppingBag aria-hidden size={22} className="text-lev-destaque" />
        Compras
      </a>
      <Link href={`${ROTAS_CONFIG.conferirFatura}?cartao=${contaId}&mes=${mes}`} className={tile}>
        <ClipboardCheck aria-hidden size={22} className="text-lev-destaque" />
        Conferir
      </Link>
      <a href="#faturas" className={tile}>
        <Receipt aria-hidden size={22} className="text-lev-destaque" />
        Faturas
      </a>
      <a href="#analise" className={tile}>
        <ChartPie aria-hidden size={22} className="text-lev-destaque" />
        Analisar
      </a>
    </nav>
  )
}
