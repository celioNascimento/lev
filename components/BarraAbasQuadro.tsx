'use client'

import { Bell, CalendarDays, HandHelping, ListChecks, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ABAS = [
  { href: '/quadro', rotulo: 'Agenda', icone: <CalendarDays aria-hidden size={24} strokeWidth={1.8} /> },
  { href: '/quadro/pedidos', rotulo: 'Pedidos', icone: <HandHelping aria-hidden size={24} strokeWidth={1.8} /> },
  { href: '/quadro/tarefas', rotulo: 'Tarefas', icone: <ListChecks aria-hidden size={24} strokeWidth={1.8} /> },
  { href: '/quadro/lembretes', rotulo: 'Lembretes', icone: <Bell aria-hidden size={24} strokeWidth={1.8} /> },
  { href: '/quadro/compras', rotulo: 'Compras', icone: <ShoppingCart aria-hidden size={24} strokeWidth={1.8} /> },
] as const

// Barra fixa embaixo do Quadro, como a das Contas. Todas as seções do Quadro estão aqui.
export function BarraAbasQuadro() {
  const caminho = usePathname()
  return (
    <nav aria-label="Seções do Quadro" className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-lev-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-2xl">
        {ABAS.map((a) => {
          const ativa = a.href === '/quadro' ? caminho === '/quadro' : caminho.startsWith(a.href)
          return (
            <li key={a.href} className="flex-1">
              <Link href={a.href} aria-current={ativa ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 px-1 py-2.5 text-xs sm:text-sm ${ativa ? 'font-semibold text-lev-destaque' : 'text-zinc-600'}`}>
                {a.icone}
                <span>{a.rotulo}</span>
                <span aria-hidden className={`mt-0.5 h-0.5 w-6 rounded-full ${ativa ? 'bg-lev-ouro' : 'bg-transparent'}`} />
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
