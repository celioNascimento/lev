'use client'

import type { ReactNode } from 'react'
import { Folha } from '@/components/Folha'
import { ListaDeCards } from '@/components/ListaDeCards'
import type { SecaoLista } from '@/lib/lista-padrao'

type Props = {
  titulo: string
  secoes: SecaoLista[]
  fechar: () => void
  // Entra depois das seções (o ☰ põe aqui o tema e o Sair).
  rodape?: ReactNode
}

// A folha do menu: as seções do modelo de lista, sem moldura própria (a folha já é o card). Toque numa linha fecha.
export function FolhaMenu({ titulo, secoes, fechar, rodape }: Props) {
  return (
    <Folha titulo={titulo} fechar={fechar}>
      <nav aria-label={titulo} className="mt-2 flex flex-col gap-2">
        <ListaDeCards secoes={secoes} variante="folha" aoEscolher={fechar} />
        {rodape}
      </nav>
    </Folha>
  )
}
