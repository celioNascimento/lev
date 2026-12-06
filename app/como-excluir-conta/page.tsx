import type { Metadata } from 'next'
import { DocumentoLegal } from '@/components/DocumentoLegal'
import { CONTROLADOR } from '@/lib/legal/controlador'
import { montarExclusaoPublica } from '@/lib/legal/exclusao-publica'
import { conexaoBancariaLigada } from '@/lib/recursos'

export const metadata: Metadata = { title: 'Como excluir a sua conta' }

// Abre sem login (lib/auth/rotas.ts): a loja de aplicativos exige um endereço público para pedir a exclusão da conta e dos dados.
export default function PaginaComoExcluirConta() {
  return <DocumentoLegal texto={montarExclusaoPublica(CONTROLADOR, conexaoBancariaLigada())} outro={{ href: '/privacidade', rotulo: 'Ler a Política de Privacidade' }} />
}
