import type { Metadata } from 'next'
import { DocumentoLegal } from '@/components/DocumentoLegal'
import { CONTROLADOR } from '@/lib/legal/controlador'
import { montarTermos } from '@/lib/legal/termos-de-uso'
import { conexaoBancariaLigada } from '@/lib/recursos'

export const metadata: Metadata = { title: 'Termos de Uso' }

// Abre sem login (lib/auth/rotas.ts): quem vai criar a conta precisa poder ler antes de aceitar.
export default function PaginaTermos() {
  return <DocumentoLegal texto={montarTermos(CONTROLADOR, conexaoBancariaLigada())} outro={{ href: '/privacidade', rotulo: 'Ler a Política de Privacidade' }} />
}
