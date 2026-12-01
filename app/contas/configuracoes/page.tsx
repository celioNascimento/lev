import type { Metadata } from 'next'
import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'

export const metadata: Metadata = { title: 'Configurações | Lev' }

// Só a lista dos assuntos: não lê dado nenhum. Cada item abre a sua própria tela.
export default function PaginaConfiguracoes() {
  return <PainelConfiguracoes />
}
