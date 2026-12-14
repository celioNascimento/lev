import { ChevronRight, CircleCheck, Sparkles, AlertTriangle } from 'lucide-react'
import Link from 'next/link'
import type { CardDaAtencao } from '@/lib/home/atencao-bloco'

// O desenho do card "Atenção do mês": o card todo leva à tela Análises. Duas linhas: o que o Levia calculou e, se houver, a leitura do Muse (com selo).
export function CartaoDaAtencaoDoMes({ card }: { card: CardDaAtencao }) {
  const { levia, muse } = card
  const IconeLevia = levia.urgente ? AlertTriangle : CircleCheck
  return (
    <Link href="/analises" aria-label="Atenção do mês: abrir as análises" className="block rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <span className="flex items-center justify-between text-sm text-zinc-600">
        Atenção do mês
        <ChevronRight aria-hidden className="size-5 text-zinc-400" />
      </span>
      <span className="mt-2 flex items-start gap-3">
        <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full ${levia.urgente ? 'bg-lev-vermelho/10 text-lev-vermelho' : 'bg-lev-verde/10 text-lev-verde'}`}>
          <IconeLevia size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium text-zinc-900">{levia.titulo}</span>
          {levia.detalhe && <span className="mt-0.5 line-clamp-2 block text-sm text-zinc-600">{levia.detalhe}</span>}
        </span>
      </span>
      {muse && (
        <span className="mt-3 flex items-start gap-3 border-t border-zinc-100 pt-3">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lev-destaque/10 text-lev-destaque">
            <Sparkles size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium text-zinc-900">
              {muse.titulo}
              <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-sm font-medium text-zinc-700">via Muse</span>
            </span>
            {muse.detalhe && <span className="mt-0.5 block text-sm text-zinc-600">{muse.detalhe}. O Levia não conferiu.</span>}
          </span>
        </span>
      )}
    </Link>
  )
}
