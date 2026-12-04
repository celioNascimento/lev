import type { Metadata } from 'next'
import { DocumentoLegal } from '@/components/DocumentoLegal'
import { CONTROLADOR } from '@/lib/legal/controlador'
import { montarPolitica } from '@/lib/legal/politica-privacidade'

export const metadata: Metadata = { title: 'Política de Privacidade | Lev' }

// Abre sem login (lib/auth/rotas.ts): quem vai criar a conta precisa poder ler antes de aceitar.
export default function PaginaPrivacidade() {
  return <DocumentoLegal texto={montarPolitica(CONTROLADOR)} outro={{ href: '/termos', rotulo: 'Ler os Termos de Uso' }} />
}
