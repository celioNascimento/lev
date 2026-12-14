import Link from 'next/link'
import { IconeCategoria } from '@/components/IconeCategoria'
import type { ReactNode } from 'react'

// Contêiner de uma linha de categoria nas listas (Mês, Previsão): um link para a tela da categoria ou, na fatia "Em processamento",
// um bloco sem toque (não há categoria para abrir). Só apresenta.
export function LinhaCategoria({ href, rotulo, semToque, grupo, children }: { href: string; rotulo: string; semToque: boolean; grupo?: string; children: ReactNode }) {
  // Com `grupo`, o círculo colorido da categoria vem à esquerda (como nos gastos do cartão); sem ele, a linha é só o texto e as barras.
  const conteudo = grupo ? (
    <span className="flex items-center gap-3">
      <IconeCategoria grupo={grupo} tamanho={36} />
      <span className="block min-w-0 flex-1">{children}</span>
    </span>
  ) : (
    children
  )
  if (semToque) return <div className="block rounded-xl py-1.5">{conteudo}</div>
  return (
    <Link href={href} aria-label={rotulo} className="block rounded-xl py-1.5">
      {conteudo}
    </Link>
  )
}
