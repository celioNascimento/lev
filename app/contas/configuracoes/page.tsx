import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { PainelConfiguracoesDaPessoa } from '@/components/PainelConfiguracoesDaPessoa'

export const metadata: Metadata = { title: 'Configurações' }

// A lista dos assuntos aparece na hora; só a linha "Gerir a família" espera saber se a pessoa pode gerir. Cada item abre a sua própria tela.
export default function PaginaConfiguracoes() {
  return (
    <Suspense fallback={<PainelConfiguracoes />}>
      <PainelConfiguracoesDaPessoa />
    </Suspense>
  )
}
