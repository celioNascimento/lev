'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link, { useLinkStatus } from 'next/link'

// Enquanto o mês novo carrega, a seta pisca e vira "…": a pessoa vê que o toque valeu, em vez de achar que a tela travou.
// useLinkStatus só funciona dentro do Link, por isso esta parte é separada.
function Simbolo({ sentido }: { sentido: Sentido }) {
  const { pending } = useLinkStatus()
  const Icone = sentido === 'anterior' ? ChevronLeft : ChevronRight
  return (
    <>
      {pending ? (
        <span aria-hidden className="animate-pulse text-xl leading-none">
          …
        </span>
      ) : (
        <Icone aria-hidden size={24} strokeWidth={1.75} />
      )}
      {pending && <span className="sr-only" role="status">Carregando o mês</span>}
    </>
  )
}

type Sentido = 'anterior' | 'proximo'
type Props = { href: string; rotulo: string; sentido: Sentido }

const alvo = 'flex size-11 items-center justify-center rounded-full'

// Seta de ir ao mês anterior ou ao seguinte (alvo de toque de 44 px).
export function SetaDoMes({ href, rotulo, sentido }: Props) {
  return (
    <Link href={href} aria-label={rotulo} className={`${alvo} text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900`}>
      <Simbolo sentido={sentido} />
    </Link>
  )
}

// No último mês que se pode abrir: o espaço da seta continua lá, só apagado.
export function SetaDesligada({ sentido }: { sentido: Sentido }) {
  const Icone = sentido === 'anterior' ? ChevronLeft : ChevronRight
  return (
    <span aria-hidden className={`${alvo} text-zinc-300`}>
      <Icone size={24} strokeWidth={1.75} />
    </span>
  )
}
