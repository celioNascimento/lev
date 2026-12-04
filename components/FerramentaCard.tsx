import { Car, ChevronRight, Hammer, Landmark, LockKeyhole, Users } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Ferramenta, FerramentaId } from '@/lib/ferramentas'

type Props = { ferramenta: Ferramenta }

const ICONES: Record<FerramentaId, { icone: ReactNode; cor: string }> = {
  banco: { icone: <Landmark size={20} />, cor: 'bg-sky-100 text-sky-800' },
  planejamento: { icone: <Hammer size={20} />, cor: 'bg-amber-100 text-amber-800' },
  cofre: { icone: <LockKeyhole size={20} />, cor: 'bg-emerald-100 text-emerald-800' },
  quadro: { icone: <Users size={20} />, cor: 'bg-violet-100 text-violet-800' },
  veiculo: { icone: <Car size={20} />, cor: 'bg-zinc-100 text-zinc-600' },
}

const linha = 'flex min-h-14 items-center gap-3 rounded-2xl bg-lev-card px-3 py-2 shadow-sm ring-1 ring-zinc-200'

// Atalho de uma ferramenta na tela inicial: uma linha compacta com ícone, nome e seta. Só apresenta; não busca dados.
export function FerramentaCard({ ferramenta }: Props) {
  const { icone, cor } = ICONES[ferramenta.id]
  const miolo = (
    <>
      <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
        {icone}
      </span>
      <span className="min-w-0 flex-1 truncate text-base font-medium text-zinc-900">{ferramenta.titulo}</span>
    </>
  )

  return (
    <li>
      {ferramenta.disponivel && ferramenta.href ? (
        <Link href={ferramenta.href} className={`${linha} hover:bg-zinc-50`}>
          {miolo}
          <ChevronRight aria-hidden size={20} className="shrink-0 text-zinc-400" />
        </Link>
      ) : (
        <div className={`${linha} opacity-80`}>
          {miolo}
          {!ferramenta.disponivel && <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-600">Em breve</span>}
        </div>
      )}
    </li>
  )
}
