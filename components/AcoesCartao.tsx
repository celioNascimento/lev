'use client'

import { ClipboardCheck, Receipt, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

const ficha = 'flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 text-base font-medium text-white hover:bg-white/25'

// Fichas no topo azul da tela do cartão: levam às compras do mês, à tela de conferência com o app (em Configurações) e à faixa de faturas.
export function AcoesCartao({ contaId, mes }: { contaId: string; mes: string }) {
  return (
    <nav aria-label="Atalhos do cartão" className="mt-4 flex flex-wrap gap-2">
      <a href="#compras" className={ficha}>
        <ShoppingBag aria-hidden size={18} />
        Compras
      </a>
      <Link href={`${ROTAS_CONFIG.conferirFatura}?cartao=${contaId}&mes=${mes}`} className={ficha}>
        <ClipboardCheck aria-hidden size={18} />
        Conferir
      </Link>
      <a href="#faturas" className={ficha}>
        <Receipt aria-hidden size={18} />
        Faturas
      </a>
    </nav>
  )
}
