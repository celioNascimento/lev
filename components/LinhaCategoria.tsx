import Link from 'next/link'
import type { ReactNode } from 'react'

// Contêiner de uma linha de categoria nas listas (Mês, Previsão): um link para a tela da categoria ou, na fatia "Em processamento",
// um bloco sem toque (não há categoria para abrir). Só apresenta.
export function LinhaCategoria({ href, rotulo, semToque, children }: { href: string; rotulo: string; semToque: boolean; children: ReactNode }) {
  if (semToque) return <div className="block rounded-xl py-2">{children}</div>
  return (
    <Link href={href} aria-label={rotulo} className="block rounded-xl py-2">
      {children}
    </Link>
  )
}
