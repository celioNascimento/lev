'use client'

import { ClipboardCheck, Receipt, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

const tile = 'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-lev-card px-1 py-2 text-sm font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200'

// Atalhos da tela do cartão, três numa linha antes do card: levam às compras do mês, à tela de conferência com o app (em Configurações) e à faixa de faturas.
export function AcoesCartao({ contaId, mes }: { contaId: string; mes: string }) {
  return (
    <nav aria-label="Atalhos do cartão" className="grid grid-cols-3 gap-2">
      <a href="#compras" className={tile}>
        <ShoppingBag aria-hidden size={20} className="text-lev-destaque" />
        Compras
      </a>
      <Link href={`${ROTAS_CONFIG.conferirFatura}?cartao=${contaId}&mes=${mes}`} className={tile}>
        <ClipboardCheck aria-hidden size={20} className="text-lev-destaque" />
        Conferir
      </Link>
      <a href="#faturas" className={tile}>
        <Receipt aria-hidden size={20} className="text-lev-destaque" />
        Faturas
      </a>
    </nav>
  )
}
