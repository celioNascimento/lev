'use client'

import { ClipboardCheck, Receipt, ShoppingBag } from 'lucide-react'

const tile = 'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2 py-3 text-base font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200'

// Atalhos da tela do cartão: levam às compras do mês, à conferência com o app e à faixa de faturas.
export function AcoesCartao() {
  // A conferência fica recolhida: abre antes de rolar até ela.
  function abrirConferencia() {
    document.getElementById('conferir')?.setAttribute('open', '')
  }
  return (
    <nav aria-label="Atalhos do cartão" className="grid grid-cols-3 gap-3">
      <a href="#compras" className={tile}>
        <ShoppingBag aria-hidden size={22} className="text-lev-azul" />
        Compras
      </a>
      <a href="#conferir" onClick={abrirConferencia} className={tile}>
        <ClipboardCheck aria-hidden size={22} className="text-lev-azul" />
        Conferir
      </a>
      <a href="#faturas" className={tile}>
        <Receipt aria-hidden size={22} className="text-lev-azul" />
        Faturas
      </a>
    </nav>
  )
}
