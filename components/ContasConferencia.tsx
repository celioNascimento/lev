import { redirect } from 'next/navigation'
import { PainelConferencia } from '@/components/PainelConferencia'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { alertasDeConferencia } from '@/services/conferencia'

// Loader da tela de Conferência: lançamentos dos últimos meses que merecem uma olhada.
export async function ContasConferencia() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  return <PainelConferencia alertas={await alertasDeConferencia(db)} />
}
