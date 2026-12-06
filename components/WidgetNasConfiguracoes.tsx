'use client'

import { ChevronRight, LayoutGrid } from 'lucide-react'
import { CartaoDaLista } from '@/components/ListaDeCards'
import { useNoAppAndroid } from '@/hooks/useNoAppAndroid'
import { LINK_PERSONALIZAR_WIDGET } from '@/lib/native/app'

// "Widget da tela inicial": só aparece dentro do app Android. Abre a tela nativa onde se escolhe o que o widget mostra.
// (Um link comum: o app Android reconhece o endereço levia://widget e abre a tela; no navegador o item nem aparece.)
export function WidgetNasConfiguracoes({ detectar }: { detectar?: () => Promise<boolean> }) {
  const noApp = useNoAppAndroid(detectar)
  if (!noApp) return null
  return (
    <CartaoDaLista titulo="Widget">
      <li>
        <a href={LINK_PERSONALIZAR_WIDGET} className="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-zinc-50">
          <LayoutGrid aria-hidden size={22} className="shrink-0 text-lev-destaque" />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-base font-medium text-zinc-900">Widget da tela inicial</span>
            <span className="block text-sm text-zinc-600">Escolha o que aparece, a ordem e se os valores ficam à mostra</span>
          </span>
          <ChevronRight aria-hidden size={20} className="shrink-0 text-zinc-400" />
        </a>
      </li>
    </CartaoDaLista>
  )
}
