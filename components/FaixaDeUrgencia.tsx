'use client'

import { BellRing, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { ListaDeCards } from '@/components/ListaDeCards'
import { agruparAtencao, descreverFaixa, type ItemAtencao } from '@/lib/home/atencao'

// A faixa de notificação no topo da tela inicial: só aparece quando há algo atrasado, de hoje ou pedindo resposta, e some quando se resolve.
// Não é um bloco: não se move nem se desliga. Fechada, é um resumo; ao tocar, abre a lista (a mais urgente primeiro).
export function FaixaDeUrgencia({ urgentes, hoje }: { urgentes: ItemAtencao[]; hoje: string }) {
  const [aberta, setAberta] = useState(false)
  const texto = descreverFaixa(urgentes, hoje)
  if (!texto) return null
  const { secoes } = agruparAtencao(urgentes, hoje, Infinity, 'Para responder')

  return (
    <section aria-label="Urgências" className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta((v) => !v)}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-left shadow-sm ring-1 ring-amber-200"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lev-ouro text-[#2b1d00]">
          <BellRing size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-amber-950">{texto.titulo}</span>
          <span className="block text-sm text-amber-900">{texto.detalhe}</span>
        </span>
        <ChevronDown aria-hidden size={20} className={`shrink-0 text-amber-800 transition-transform ${aberta ? 'rotate-180' : ''}`} />
      </button>
      {aberta && <ListaDeCards secoes={secoes} />}
    </section>
  )
}
