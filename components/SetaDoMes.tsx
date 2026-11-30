'use client'

import Link, { useLinkStatus } from 'next/link'

// Enquanto o mês novo carrega, a seta pisca e vira "…": a pessoa vê que o toque valeu, em vez de achar que a tela travou.
// useLinkStatus só funciona dentro do Link, por isso esta parte é separada.
function Simbolo({ simbolo }: { simbolo: string }) {
  const { pending } = useLinkStatus()
  return (
    <>
      <span aria-hidden className={pending ? 'animate-pulse' : undefined}>
        {pending ? '…' : simbolo}
      </span>
      {pending && <span className="sr-only" role="status">Carregando o mês</span>}
    </>
  )
}

type Props = { href: string; rotulo: string; simbolo: string }

// Seta de ir ao mês anterior ou ao seguinte.
export function SetaDoMes({ href, rotulo, simbolo }: Props) {
  return (
    <Link href={href} aria-label={rotulo} className="min-w-14 rounded-full px-4 py-1.5 text-center text-lg hover:bg-white/10">
      <Simbolo simbolo={simbolo} />
    </Link>
  )
}
